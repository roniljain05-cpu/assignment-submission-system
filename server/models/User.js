import mongoose from 'mongoose';
const userSchema = new mongoose.Schema({name:{type:String,required:true,trim:true,minLength:2,maxLength:80},email:{type:String,required:true,unique:true,lowercase:true,trim:true},password:{type:String,required:true,select:false},role:{type:String,enum:['student','faculty'],default:'student'}},{timestamps:{createdAt:true,updatedAt:false}});
export default mongoose.model('User',userSchema);
