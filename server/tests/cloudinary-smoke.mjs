import 'dotenv/config';
import {randomUUID} from 'node:crypto';
import mongoose from 'mongoose';
import {v2 as cloudinary} from 'cloudinary';
import User from '../models/User.js';
import Assignment from '../models/Assignment.js';
import Submission from '../models/Submission.js';

const api='http://127.0.0.1:4000/api';
const marker=`cloudinary-smoke-${randomUUID()}`;
const mail=(suffix)=>`${marker}-${suffix}@example.invalid`;
const accounts=[];
let assignmentId,submissionId,fileUrl;
let studentId,outsiderToken;
const result={cloudinaryUpload:false,mongoUrlMatches:false,facultyDownload:false,unauthorizedDenied:false,cloudinaryAssetRemoved:false,testRecordsRemoved:false};

async function call(path,{token,...options}={}){
  const headers=new Headers(options.headers||{});
  if(token)headers.set('Authorization',`Bearer ${token}`);
  return fetch(`${api}${path}`,{...options,headers});
}
async function json(response){const data=await response.json();if(!response.ok)throw new Error(`API ${response.status}: ${data.message||'request failed'}`);return data;}

try{
  if(!process.env.CLOUDINARY_CLOUD_NAME||!process.env.CLOUDINARY_API_KEY||!process.env.CLOUDINARY_API_SECRET)throw new Error('Cloudinary configuration is incomplete');
  await mongoose.connect(process.env.MONGODB_URI);
  const facultyData=await json(await call('/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Smoke Faculty',email:mail('faculty'),password:'Smoke-test-password-123',role:'faculty',inviteCode:process.env.FACULTY_INVITE_CODE})}));accounts.push(facultyData.user.id);
  const studentData=await json(await call('/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Smoke Student',email:mail('student'),password:'Smoke-test-password-123'})}));accounts.push(studentData.user.id);studentId=studentData.user.id;
  const outsiderData=await json(await call('/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Smoke Outsider',email:mail('outsider'),password:'Smoke-test-password-123'})}));accounts.push(outsiderData.user.id);outsiderToken=outsiderData.token;

  const assignment=await json(await call('/assignments',{token:facultyData.token,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title:'Cloudinary smoke test',description:'Temporary upload verification.',subject:'System check',deadline:new Date(Date.now()+60*60*1000).toISOString()})}));
  assignmentId=assignment.assignment._id;

  const form=new FormData();
  form.set('assignmentId',assignmentId);
  form.set('description','Temporary Cloudinary integration verification.');
  form.set('file',new Blob([Buffer.from('%PDF-1.4\n% CampusDesk Cloudinary smoke test\n%%EOF\n')],{type:'application/pdf'}),'campusdesk-cloudinary-smoke.pdf');
  const uploaded=await json(await call('/submissions',{token:studentData.token,method:'POST',body:form}));
  submissionId=uploaded.submission._id;
  fileUrl=uploaded.submission.fileUrl;
  result.cloudinaryUpload=new URL(fileUrl).hostname==='res.cloudinary.com';
  if(!result.cloudinaryUpload)throw new Error('Upload response did not contain a Cloudinary secure URL');

  const saved=await Submission.findById(submissionId).select('fileUrl');
  result.mongoUrlMatches=Boolean(saved&&saved.fileUrl===fileUrl);
  if(!result.mongoUrlMatches)throw new Error('MongoDB fileUrl does not match the Cloudinary upload URL');

  const downloaded=await call(`/submissions/${submissionId}/download`,{token:facultyData.token});
  const bytes=Buffer.from(await downloaded.arrayBuffer());
  result.facultyDownload=downloaded.status===200&&bytes.toString('utf8').startsWith('%PDF-1.4');
  if(!result.facultyDownload)throw new Error(`Authorized faculty download failed (HTTP ${downloaded.status})`);

  const denied=await call(`/submissions/${submissionId}/download`,{token:outsiderData.token});
  result.unauthorizedDenied=denied.status===403;
  if(!result.unauthorizedDenied)throw new Error(`Unauthorized download was not rejected (HTTP ${denied.status})`);
}catch(error){
  result.failure=error?.message||'Smoke test failed';
  if(!submissionId&&assignmentId&&studentId&&outsiderToken){
    try{
      const fixture=await Submission.create({assignmentId,studentId,fileUrl:'https://res.cloudinary.com/test/raw/upload/smoke-placeholder.pdf',originalFileName:'smoke-placeholder.pdf'});
      submissionId=fixture.id;
      const denied=await call(`/submissions/${submissionId}/download`,{token:outsiderToken});
      result.unauthorizedDenied=denied.status===403;
    }catch{result.unauthorizedDenied=false;}
  }
}finally{
  if(fileUrl){
    try{
      const path=new URL(fileUrl).pathname;
      let publicId=decodeURIComponent(path.split('/upload/')[1]||'').replace(/^v\d+\//,'');
      cloudinary.config({cloud_name:process.env.CLOUDINARY_CLOUD_NAME,api_key:process.env.CLOUDINARY_API_KEY,api_secret:process.env.CLOUDINARY_API_SECRET});
      const deleted=await cloudinary.uploader.destroy(publicId,{resource_type:'raw',type:'upload',invalidate:true});
      result.cloudinaryAssetRemoved=deleted.result==='ok'||deleted.result==='not found';
    }catch{result.cloudinaryAssetRemoved=false;}
  }
  try{
    if(submissionId)await Submission.deleteOne({_id:submissionId});
    if(assignmentId)await Assignment.deleteOne({_id:assignmentId});
    if(accounts.length)await User.deleteMany({_id:{$in:accounts}});
    result.testRecordsRemoved=true;
  }catch{result.testRecordsRemoved=false;}
  await mongoose.disconnect();
}

console.log(JSON.stringify(result,null,2));
if(!result.cloudinaryUpload||!result.mongoUrlMatches||!result.facultyDownload||!result.unauthorizedDenied||!result.testRecordsRemoved||(fileUrl&&!result.cloudinaryAssetRemoved))process.exitCode=1;
