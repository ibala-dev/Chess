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
      <h1 className="font-display font-bold text-3xl text-white">Logout
      </h1>
    </button>
  );
}       