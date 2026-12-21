import { useState } from "react";
import { Bell, Plus, Search } from "lucide-react";

export type PanelKind = "friends" | "messages" | "notifications";

export function SidePanel({ kind }: { kind: PanelKind }) {
  const [tab, setTab] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(true);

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

  const tabs = kind === "messages" ? ["Messages", "Chat"] : ["Friends", "Requests"];

  return (
    <div className="sp">
      <div className="sp-tabs">
        {tabs.map((t, i) => (
          <button key={t} className={`sp-tab${tab === i ? " on" : ""}`} onClick={() => setTab(i)}>
            {t}
          </button>
        ))}
      </div>

      {kind === "friends" && tab === 0 && (
        <div className="sp-search">
          <Search size={16} />
          <input placeholder="Search Friends" disabled />
        </div>
      )}

      <div className="sp-body sp-center">
        <p>
          {kind === "messages"
            ? tab === 0 ? "No messages yet" : "No chats yet"
            : tab === 0 ? "No friends yet" : "No friend requests"}
        </p>
      </div>

      <div className="sp-foot">
        {kind === "messages" ? (
          <button className="sp-link" disabled><Plus size={16} /> New Message</button>
        ) : (
          <button className="sp-link" disabled>See All Friends</button>
        )}
      </div>
    </div>
  );
}