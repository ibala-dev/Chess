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
      <h1 className="flex items-center gap-3 rounded px-3 py-2 text-xl font-semibold text-white hover:bg-white/10 ${">Logout
      </h1>
    </button>
  );
}       