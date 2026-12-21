import './App.css';
import { Navigate, Route, Routes } from 'react-router-dom';
import { SignedIn, SignedOut, RedirectToSignIn } from '@neondatabase/neon-js/auth/react';
import { Landing } from './screens/Landing';
import { Home } from './screens/Home';
import { Game } from './screens/Game';
import { Auth } from './pages/auth';
import { Account } from './pages/account';
import { Puzzles } from './screens/Puzzles';
import { Bot } from './screens/Bot';
import { Learn, Lesson } from './screens/Learn';
import { Profile } from './screens/Profile';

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
                <Navigate to="/home" replace />
              </SignedIn>
            </>
          }
        />
        <Route
          path="/home"
          element={
            <>
              <SignedIn>
                <Home />
              </SignedIn>
              <RedirectToSignIn />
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
        <Route
          path="/profile/:userId"
          element={
            <>
              <SignedIn>
                <Profile />
              </SignedIn>
              <RedirectToSignIn />
            </>
          }
        />
        <Route path="/auth/:pathname" element={<Auth />} />
        <Route path="/account/:pathname" element={<Account />} />
        <Route path="/puzzles" element={<Puzzles />} />
        <Route path="/bot" element={<Bot />} />
        <Route path="/learn" element={<Learn />} />
        <Route path="/learn/:id" element={<Lesson />} />

        <Route path="/play" element={<Navigate to="/game" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}

export default App;