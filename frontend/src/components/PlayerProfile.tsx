import { authClient } from '../lib/neon';
import { LogoutButton } from './LogoutButton';

export function PlayerProfile() {
  const { data: session, isPending } = authClient.useSession();

  if (isPending || !session) return null;

  const { name, image, email } = session.user;
  const displayName = name || email.split('@')[0];

  return (
    <div className="flex  items-center  text-white">
      {image ? (
        <img src={image} alt="" className="h-10 w-10 rounded object-cover" />
      ) : (
        <div className="flex h-10 w-10 items-center justify-center rounded bg-stone-600 font-bold">
          {displayName[0].toUpperCase()}
        </div>
      )}
      <span className="font-semibold">{displayName}</span>
      <LogoutButton/>
    </div>
  );
}