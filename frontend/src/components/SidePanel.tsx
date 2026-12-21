import { useEffect, useState } from "react";
import { Bell, Plus, Search } from "lucide-react";
import { getAuthToken } from "../lib/neon";

export type PanelKind = "friends" | "messages" | "notifications";

type Person = { userId: string; name: string };
type FriendRequest = { id: string; userId: string; name: string };
type FriendsData = { friends: Person[]; requests: FriendRequest[]; sentIds: string[] };

const API = (import.meta.env.VITE_WS_URL as string).replace(/^ws/, "http");

async function api(path: string, body?: object) {
  const token = await getAuthToken();
  return fetch(`${API}${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
}

function FriendsPanel() {
  const [tab, setTab] = useState(0);
  const [data, setData] = useState<FriendsData>({ friends: [], requests: [], sentIds: [] });
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Person[]>([]);
  const [msg, setMsg] = useState("");

  const load = async () => {
    try {
      const res = await api("/api/friends");
      if (res.ok) setData(await res.json());
    } catch {
      /* keep old data */
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (q.trim().length < 2) {
      setResults([]);
      return;
    }
    let cancelled = false;
    const id = setTimeout(async () => {
      try {
        const res = await api(`/api/users/search?q=${encodeURIComponent(q.trim())}`);
        if (res.ok && !cancelled) setResults((await res.json()).users);
      } catch {
        /* ignore */
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [q]);

  const add = async (userId: string) => {
    const res = await api("/api/friends/request", { userId });
    if (res.ok) setMsg("Request sent");
    else setMsg((await res.json()).error ?? "Could not send");
    load();
  };

  const answer = async (id: string, accept: boolean) => {
    await api("/api/friends/respond", { id, accept });
    load();
  };

  const isFriend = (id: string) => data.friends.some((f) => f.userId === id);
  const isSent = (id: string) => data.sentIds.includes(id);
  const hasAsked = (id: string) => data.requests.some((r) => r.userId === id);

  return (
    <div className="sp">
      <div className="sp-tabs">
        <button className={`sp-tab${tab === 0 ? " on" : ""}`} onClick={() => setTab(0)}>
          Friends
        </button>
        <button className={`sp-tab${tab === 1 ? " on" : ""}`} onClick={() => setTab(1)}>
          Requests{data.requests.length > 0 ? ` (${data.requests.length})` : ""}
        </button>
      </div>

      {tab === 0 && (
        <div className="sp-search">
          <Search size={16} />
          <input placeholder="Search players" value={q} onChange={(e) => { setQ(e.target.value); setMsg(""); }} />
        </div>
      )}

      <div className="sp-body">
        {msg && <p className="sp-msg">{msg}</p>}

        {tab === 0 && q.trim().length >= 2 && (
          <>
            {results.length === 0 && <p className="sp-empty">No players found</p>}
            {results.map((p) => (
              <div key={p.userId} className="sp-row">
                <span className="sp-avatar">{p.name.charAt(0).toUpperCase()}</span>
                <span className="sp-name">{p.name}</span>
                {isFriend(p.userId) ? (
                  <span className="sp-tag">Friends</span>
                ) : isSent(p.userId) ? (
                  <span className="sp-tag">Requested</span>
                ) : (
                  <button className="sp-btn" onClick={() => add(p.userId)}>
                    {hasAsked(p.userId) ? "Accept" : "Add"}
                  </button>
                )}
              </div>
            ))}
          </>
        )}

        {tab === 0 && q.trim().length < 2 && (
          <>
            {data.friends.length === 0 && <p className="sp-empty">No friends yet. Search a name to add one.</p>}
            {data.friends.map((f) => (
              <div key={f.userId} className="sp-row">
                <span className="sp-avatar">{f.name.charAt(0).toUpperCase()}</span>
                <span className="sp-name">{f.name}</span>
              </div>
            ))}
          </>
        )}

        {tab === 1 && (
          <>
            {data.requests.length === 0 && <p className="sp-empty">No friend requests</p>}
            {data.requests.map((r) => (
              <div key={r.id} className="sp-row">
                <span className="sp-avatar">{r.name.charAt(0).toUpperCase()}</span>
                <span className="sp-name">{r.name}</span>
                <button className="sp-btn" onClick={() => answer(r.id, true)}>Accept</button>
                <button className="sp-btn ghost" onClick={() => answer(r.id, false)}>Decline</button>
              </div>
            ))}
          </>
        )}
      </div>

      <div className="sp-foot">
        <button className="sp-link" disabled>See All Friends</button>
      </div>
    </div>
  );
}

export function SidePanel({ kind }: { kind: PanelKind }) {
  const [tab, setTab] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(true);

  if (kind === "friends") return <FriendsPanel />;

  if (kind === "notifications") {
    return (
      <div className="sp">
        <div className="sp-body sp-center">
          <Bell size={44} className="sp-bell" />
          <strong>You're All Caught Up!</strong>
          <p>Notifications about games and players will appear here</p>
        </div>
        <div className="sp-foot">
          <span />
          <label className="sp-toggle">
            Only show unread
            <input type="checkbox" checked={unreadOnly} onChange={(e) => setUnreadOnly(e.target.checked)} />
          </label>
        </div>
      </div>
    );
  }

  const tabs = ["Messages", "Chat"];

  return (
    <div className="sp">
      <div className="sp-tabs">
        {tabs.map((t, i) => (
          <button key={t} className={`sp-tab${tab === i ? " on" : ""}`} onClick={() => setTab(i)}>
            {t}
          </button>
        ))}
      </div>
      <div className="sp-body sp-center">
        <p>{tab === 0 ? "No messages yet" : "No chats yet"}</p>
      </div>
      <div className="sp-foot">
        <button className="sp-link" disabled><Plus size={16} /> New Message</button>
      </div>
    </div>
  );
}