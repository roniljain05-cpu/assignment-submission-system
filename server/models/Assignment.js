import mongoose from 'mongoose';
const schema = new mongoose.Schema({title:{type:String,required:true,trim:true,maxLength:140},description:{type:String,required:true,maxLength:5000},subject:{type:String,required:true,trim:true,maxLength:100},deadline:{type:Date,required:true},facultyId:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true}},{timestamps:{createdAt:true,updatedAt:false}});
export default mongoose.model('Assignment',schema);
