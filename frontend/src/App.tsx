import { Routes, Route } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import HomePage from './pages/Home';
import UploadPage from './pages/Upload';
import PostPage from './pages/Post';
import ProfilePage from './pages/Profile';
import InvestmentsPage from './pages/Investments';

function App() {
  return (
    <Routes>
      <Route path="/" element={<Dashboard />} />
      <Route path="/home" element={<HomePage />} />
      <Route path="/movies" element={<Dashboard />} />
      <Route path="/music" element={<Dashboard />} />
      <Route path="/pictures" element={<Dashboard />} />
      <Route path="/reels" element={<Dashboard />} />
      <Route path="/trending" element={<Dashboard />} />
      <Route path="/favorites" element={<Dashboard />} />
      <Route path="/settings" element={<ProfilePage />} />
      <Route path="/support" element={<HomePage />} />
      <Route path="/upload" element={<UploadPage />} />
      <Route path="/post/:id" element={<PostPage />} />
      <Route path="/profile/:wallet" element={<ProfilePage />} />
      <Route path="/profile" element={<ProfilePage />} />
      <Route path="/investments" element={<InvestmentsPage />} />
    </Routes>
  );
}

export default App;
