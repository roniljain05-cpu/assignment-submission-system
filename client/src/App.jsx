import {BrowserRouter,Routes,Route,Navigate} from 'react-router-dom';
import {AuthProvider} from './context/AuthContext';
import Protected from './components/Protected';
import Layout from './components/Layout';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import {Assignments,AssignmentDetail,CreateAssignment,SubmissionList,SubmissionDetail,Profile} from './pages/Workspace';
import './styles.css';

export default function App(){return <BrowserRouter><AuthProvider><Routes>
  <Route path="/login" element={<Auth mode="login"/>}/><Route path="/register" element={<Auth mode="register"/>}/>
  <Route element={<Protected/>}><Route element={<Layout/>}>
    <Route index element={<Dashboard/>}/><Route path="assignments" element={<Assignments/>}/><Route path="assignments/:id" element={<AssignmentDetail/>}/>
    <Route path="create" element={<Protected role="faculty"/>}><Route index element={<CreateAssignment/>}/></Route>
    <Route path="submissions" element={<SubmissionList/>}/><Route path="submissions/:id" element={<SubmissionDetail/>}/><Route path="profile" element={<Profile/>}/>
  </Route></Route><Route path="*" element={<Navigate to="/" replace/>}/>
</Routes></AuthProvider></BrowserRouter>}
