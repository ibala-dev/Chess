import './App.css';
import { Navigate, Route, Routes } from 'react-router-dom';
import { SignedIn, RedirectToSignIn } from '@neondatabase/neon-js/auth/react';
import { Landing } from './screens/Landing';
import { Game } from './screens/Game';
import { Auth } from './pages/auth';
import { Account } from './pages/account';
import { Puzzles } from './screens/Puzzles';
import { Bot } from './screens/Bot';
import { Analyze } from './screens/Analyze.tsx';
import { SignedOut } from '@neondatabase/neon-js/auth/react';
import { Learn, Lesson } from './screens/Learn';
function App() {
  return (
    <div className="min-h-screen bg-[#302e2b]">
      <Routes>
      <Route
  path="/"
  element={
    <>
      <SignedOut>
        <Landing />
      </SignedOut>
      <SignedIn>
        <Navigate to="/game" replace />
      </SignedIn>
    </>
  }
/>
        <Route
          path="/game"
          element={
            <>
              <SignedIn>
                <Game />
              </SignedIn>
              <RedirectToSignIn />
            </>
          }
        />
        <Route path="/auth/:pathname" element={<Auth />} />
        <Route path="/account/:pathname" element={<Account />} />
        <Route path="/puzzles" element={<Puzzles />} />
        <Route path="/bot" element={<Bot />} />
        <Route path="/analyze" element={<Analyze />} />

        <Route path="/play" element={<Navigate to="/game" replace />} />
        <Route path="/home" element={<Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
        <Route path="/learn" element={<Learn />} />
      <Route path="/learn/:id" element={<Lesson />} />
      </Routes>
    </div>
  );
}

export default App;
