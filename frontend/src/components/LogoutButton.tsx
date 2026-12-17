import { useNavigate } from 'react-router-dom';
import { authClient } from '../lib/neon';

export function LogoutButton() {
  const navigate = useNavigate();
    const logout = async () => {
    const { error } = await authClient.signOut();
    if (!error) navigate('/');
  };

  return (
    <button onClick={logout} className="text-white hover:underline">
      Logout
    </button>
  );
}       