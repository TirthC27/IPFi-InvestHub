import { Routes, Route } from 'react-router-dom';
import HomePage from './pages/Home';
import UploadPage from './pages/Upload';
import PostPage from './pages/Post';
import ProfilePage from './pages/Profile';

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/upload" element={<UploadPage />} />
      <Route path="/post/:id" element={<PostPage />} />
      <Route path="/profile/:wallet" element={<ProfilePage />} />
      <Route path="/profile" element={<ProfilePage />} />
    </Routes>
  );
}

export default App;
