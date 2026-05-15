interface User {
  id: string;
  username: string;
  joinedAt: string;
}

interface OnlineUsersProps {
  users: User[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
}

export default function OnlineUsers({ users, searchQuery, onSearchChange }: OnlineUsersProps) {
  const filtered = users.filter((u) =>
    u.username.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="users-panel flex flex-col h-full overflow-hidden">
      <div className="p-1.5 border-b border-gray-200 bg-gray-50">
        <input
          type="text"
          placeholder="Nik arama"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full border border-gray-300 rounded px-2 py-1 text-sm outline-none focus:border-purple-500 text-center transition-colors"
        />
      </div>
      <div className="flex-1 overflow-y-auto chat-scroll">
        {filtered.length === 0 ? (
          <div className="text-center text-gray-400 text-xs py-4">Kullanıcı yok</div>
        ) : (
          filtered.map((user) => (
            <div
              key={user.id}
              className="px-2 py-1.5 hover:bg-purple-50 cursor-pointer border-b border-gray-100 transition-colors"
            >
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-green-500 flex-shrink-0"></span>
                <span className="text-xs text-gray-700 truncate">{user.username}</span>
              </div>
            </div>
          ))
        )}
      </div>
      <div className="px-2 py-1 border-t border-gray-200 bg-gray-50">
        <span className="text-xs text-gray-500">{users.length} online</span>
      </div>
    </div>
  );
}
