import React, { useState, useEffect, useRef, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import { SocketContext } from '../context/SocketContext';
import { NotificationContext } from '../context/NotificationContext';
import api from '../services/api';
import { 
  MessageSquare, Hash, Users, Bell, LogOut, Send, 
  Plus, Check, MessageCircle, AlertCircle, Search, 
  Smile, Paperclip, Activity, Image, Menu, Info,
  X, Shield, Clock, ChevronRight, Globe
} from 'lucide-react';
import EmojiPicker from 'emoji-picker-react';

const getAvatarGradient = (username) => {
  if (!username) return 'bg-teal-600';
  const colors = [
    'bg-teal-600', 'bg-emerald-600', 'bg-blue-600', 
    'bg-rose-600', 'bg-amber-600', 'bg-cyan-600', 'bg-pink-600'
  ];
  let hash = 0;
  for (let i = 0; i < username.length; i++) hash = username.charCodeAt(i) + ((hash << 5) - hash);
  return colors[Math.abs(hash) % colors.length];
};

const LANGUAGES = [
  { code: 'original', name: 'Original 🌐' },
  { code: 'en', name: 'English 🇺🇸' },
  { code: 'es', name: 'Spanish 🇪🇸' },
  { code: 'fr', name: 'French 🇫🇷' },
  { code: 'de', name: 'German 🇩🇪' },
  { code: 'hi', name: 'Hindi 🇮🇳' },
  { code: 'zh-CN', name: 'Chinese 🇨🇳' },
  { code: 'ja', name: 'Japanese 🇯🇵' }
];

const Dashboard = () => {
  const { user, logout } = useContext(AuthContext);
  const { socket } = useContext(SocketContext);
  const { notifications, unreadCount, markAsRead, clearAllNotifications } = useContext(NotificationContext);

  const [rooms, setRooms] = useState([]);
  const [activeRoom, setActiveRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [typingUsers, setTypingUsers] = useState({});
  
  const [isLeftSidebarOpen, setIsLeftSidebarOpen] = useState(false);
  const [isRightSidebarOpen, setIsRightSidebarOpen] = useState(false);
  const [showNotificationDropdown, setShowNotificationDropdown] = useState(false);
  const [showCreateRoomModal, setShowCreateRoomModal] = useState(false);
  const [visibleUsernameMsgId, setVisibleUsernameMsgId] = useState(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomDesc, setNewRoomDesc] = useState('');
  const [newRoomIsPrivate, setNewRoomIsPrivate] = useState(false);
  const [newRoomMembers, setNewRoomMembers] = useState('');
  const [channelAlert, setChannelAlert] = useState(null);
  const [roomError, setRoomError] = useState('');
  const [channelSearchQuery, setChannelSearchQuery] = useState('');
  const [messageSearchQuery, setMessageSearchQuery] = useState('');

  const [selectedLanguage, setSelectedLanguage] = useState('original');
  const [translatedMessages, setTranslatedMessages] = useState({});

  const [roomMembers, setRoomMembers] = useState({ admin: null, authorized: [] });
  const [inviteUsername, setInviteUsername] = useState('');
  const [inviteError, setInviteError] = useState('');
  const [inviteSuccess, setInviteSuccess] = useState('');

  const messageFeedRef = useRef(null);
  const messageEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const fetchRooms = async () => {
    try {
      const res = await api.get('/api/rooms');
      setRooms(res.data);
      if (res.data.length > 0 && !activeRoom) setActiveRoom(res.data[0]);
    } catch (err) { console.error(err); }
  };

  useEffect(() => { fetchRooms(); }, []);

  useEffect(() => {
    if (!activeRoom) return;
    const fetchMessages = async () => {
      try {
        const res = await api.get(`/api/messages/${activeRoom._id}`);
        setMessages(res.data);
      } catch (err) { console.error(err); }
    };
    const fetchMembers = async () => {
      try {
        const res = await api.get(`/api/rooms/${activeRoom._id}/members`);
        setRoomMembers(res.data);
      } catch (err) { console.error(err); }
    };

    fetchMessages();
    fetchMembers();

    if (socket) socket.emit('joinRoom', activeRoom._id);
    setTypingUsers({});
    setInviteError(''); setInviteSuccess(''); setInviteUsername('');
  }, [activeRoom, socket]);

  useEffect(() => {
    if (!socket) return;
    const handleReceiveMessage = (message) => {
      if (activeRoom && message.roomId === activeRoom._id) {
        setMessages(prev => [...prev, message]);
      }
    };
    const handleOnlineUsersList = (users) => setOnlineUsers(users);
    const handleTyping = ({ username, isTyping }) => {
      setTypingUsers(prev => {
        const updated = { ...prev };
        if (isTyping) updated[username] = true;
        else delete updated[username];
        return updated;
      });
    };

    const handleRoomAdded = (newRoom) => {
      setRooms(prev => {
        if (prev.some(r => r._id === newRoom._id)) return prev;
        return [...prev, newRoom].sort((a, b) => a.name.localeCompare(b.name));
      });
      setActiveRoom(current => current || newRoom);
      setChannelAlert(`You have been added to #${newRoom.name}!`);
      setTimeout(() => setChannelAlert(null), 6000);
    };

    const handleRoomCreated = (newRoom) => {
      setRooms(prev => {
        if (prev.some(r => r._id === newRoom._id)) return prev;
        return [...prev, newRoom].sort((a, b) => a.name.localeCompare(b.name));
      });
      setActiveRoom(current => current || newRoom);
    };

    const handleRoomMembersUpdated = ({ roomId, member }) => {
      if (activeRoom && activeRoom._id === roomId) {
        setRoomMembers(prev => {
          if (!prev || !prev.authorized) return prev;
          if (prev.authorized.some(m => m.id === member.id)) return prev;
          return {
            ...prev,
            authorized: [...prev.authorized, member]
          };
        });
      }
    };

    socket.on('receiveMessage', handleReceiveMessage);
    socket.on('onlineUsersList', handleOnlineUsersList);
    socket.on('typing', handleTyping);
    socket.on('roomCreated', handleRoomCreated);
    socket.on('roomAdded', handleRoomAdded);
    socket.on('roomMembersUpdated', handleRoomMembersUpdated);

    return () => {
      socket.off('receiveMessage', handleReceiveMessage);
      socket.off('onlineUsersList', handleOnlineUsersList);
      socket.off('typing', handleTyping);
      socket.off('roomCreated', handleRoomCreated);
      socket.off('roomAdded', handleRoomAdded);
      socket.off('roomMembersUpdated', handleRoomMembersUpdated);
    };
  }, [socket, activeRoom]);

  useEffect(() => {
    if (messageFeedRef.current) {
      messageFeedRef.current.scrollTo({
        top: messageFeedRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  }, [messages, typingUsers]);

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!inputText.trim() || !activeRoom || !socket) return;
    socket.emit('sendMessage', { roomId: activeRoom._id, message: inputText.trim() });
    setInputText('');
    socket.emit('typing', { roomId: activeRoom._id, isTyping: false });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
  };

  const handleInputChange = (e) => {
    setInputText(e.target.value);
    if (!socket || !activeRoom) return;
    socket.emit('typing', { roomId: activeRoom._id, isTyping: true });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit('typing', { roomId: activeRoom._id, isTyping: false });
    }, 2000);
  };

  const handleCreateRoom = async (e) => {
    e.preventDefault();
    setRoomError('');
    if (!newRoomName.trim()) return;
    try {
      const res = await api.post('/api/rooms', {
        name: newRoomName.trim(),
        description: newRoomDesc.trim(),
        isPrivate: newRoomIsPrivate,
        initialMembers: newRoomMembers.trim()
      });
      setRooms(prev => {
        if (prev.some(r => r._id === res.data._id)) return prev;
        return [...prev, res.data].sort((a, b) => a.name.localeCompare(b.name));
      });
      setActiveRoom(res.data);
      setShowCreateRoomModal(false);
      setNewRoomName(''); setNewRoomDesc(''); setNewRoomIsPrivate(false); setNewRoomMembers('');
    } catch (err) { setRoomError(err.response?.data?.message || 'Failed to create room'); }
  };

  const handleAuthorizeUser = async (e) => {
    e.preventDefault();
    setInviteError(''); setInviteSuccess('');
    if (!inviteUsername.trim() || !activeRoom) return;
    try {
      const res = await api.post(`/api/rooms/${activeRoom._id}/authorize`, { username: inviteUsername.trim() });
      setInviteSuccess(res.data.message);
      setInviteUsername('');
      const updatedMembers = await api.get(`/api/rooms/${activeRoom._id}/members`);
      setRoomMembers(updatedMembers.data);
    } catch (err) { setInviteError(err.response?.data?.message || 'Failed to authorize user'); }
  };

  const filteredRooms = rooms.filter(room => 
    room.name.toLowerCase().includes(channelSearchQuery.toLowerCase()) ||
    (room.description && room.description.toLowerCase().includes(channelSearchQuery.toLowerCase()))
  );

  const filteredMessages = messages.filter(msg => 
    msg.message.toLowerCase().includes(messageSearchQuery.toLowerCase()) ||
    (msg.senderUsername && msg.senderUsername.toLowerCase().includes(messageSearchQuery.toLowerCase()))
  );

  useEffect(() => {
    setMessageSearchQuery('');
  }, [activeRoom]);

  useEffect(() => {
    if (selectedLanguage === 'original' || messages.length === 0) return;
    const translateMessages = async () => {
      const newTranslations = { ...translatedMessages };
      let updated = false;
      for (const msg of messages) {
        const cacheKey = `${msg._id || msg.timestamp}_${selectedLanguage}`;
        if (!newTranslations[cacheKey]) {
          try {
            const res = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${selectedLanguage}&dt=t&q=${encodeURIComponent(msg.message)}`);
            if (res.ok) {
              const data = await res.json();
              const translatedText = data[0].map(item => item[0]).join('');
              if (translatedText) { newTranslations[cacheKey] = translatedText; updated = true; }
            }
          } catch (err) {}
        }
      }
      if (updated) setTranslatedMessages(newTranslations);
    };
    translateMessages();
  }, [messages, selectedLanguage]);

  return (
    <div className="fixed inset-0 w-full h-full h-[100dvh] flex bg-transparent text-slate-200 font-sans overflow-hidden overscroll-none select-none">
      
      {/* 1. LEFT SIDEBAR (Rooms & Navigation) */}
      {isLeftSidebarOpen && (
        <div className="lg:hidden fixed inset-0 bg-slate-950/80 z-30 backdrop-blur-sm" onClick={() => setIsLeftSidebarOpen(false)} />
      )}
      <div className={`w-72 lg:w-72 h-full max-h-full bg-slate-950 border-r border-slate-800/50 flex flex-col shrink-0 z-40 fixed lg:relative transition-transform duration-300 overflow-hidden ${isLeftSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        
        {/* Brand */}
        <div className="h-16 flex items-center px-5 border-b border-slate-800/50 shrink-0">
          <MessageSquare className="w-6 h-6 text-teal-500 mr-2" />
          <h1 className="text-xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-emerald-200 tracking-tight">ChatPulse</h1>
        </div>

        {/* Search Channels */}
        <div className="p-4 shrink-0">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
            <input 
              type="text" 
              placeholder="Search channels..." 
              value={channelSearchQuery}
              onChange={(e) => setChannelSearchQuery(e.target.value)}
              className="w-full bg-slate-950/50 border border-slate-800 rounded-lg pl-9 pr-8 py-2 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-teal-500/50 transition-colors"
            />
            {channelSearchQuery && (
              <button 
                onClick={() => setChannelSearchQuery('')}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-200 text-xs px-1"
                title="Clear channel search"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Channels */}
        <div className="flex-1 min-h-0 overflow-y-auto px-2 space-y-5 scrollbar-thin overscroll-contain">
          <div>
            <div className="flex items-center justify-between px-3 mb-2">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Channels</span>
              <button onClick={() => setShowCreateRoomModal(true)} className="text-slate-400 hover:text-teal-400 transition-colors p-1 rounded hover:bg-slate-800">
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-0.5">
              {filteredRooms.map(room => {
                const isActive = activeRoom?._id === room._id;
                return (
                  <button
                    key={room._id}
                    onClick={() => { setActiveRoom(room); setIsLeftSidebarOpen(false); }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all ${
                      isActive ? 'bg-gradient-to-r from-teal-500/20 to-transparent border-l-2 border-teal-400 text-teal-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] font-bold' : 'text-slate-200 font-semibold hover:bg-slate-800/50 hover:text-white'
                    }`}
                  >
                    {room.adminId ? <Shield className="w-4 h-4 shrink-0 opacity-70" /> : <Hash className="w-4 h-4 shrink-0 opacity-70" />}
                    <span className="truncate flex-1 text-left">{room.name}</span>
                    {isActive && <div className="w-1.5 h-1.5 rounded-full bg-teal-500 shrink-0" />}
                  </button>
                );
              })}
              {filteredRooms.length === 0 && (
                <div className="py-6 px-3 text-center">
                  <p className="text-xs text-slate-500">No channels found</p>
                  {channelSearchQuery && (
                    <button 
                      onClick={() => setChannelSearchQuery('')} 
                      className="mt-2 text-[11px] text-teal-400 hover:underline"
                    >
                      Clear search
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* User Profile */}
        <div className="p-4 border-t border-slate-800/50 bg-slate-900/20 shrink-0 flex items-center justify-between">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className={`w-9 h-9 rounded-lg ${getAvatarGradient(user?.username)} flex items-center justify-center text-white font-bold text-sm shrink-0`}>
              {user?.username?.substring(0, 2).toUpperCase()}
            </div>
            <div className="truncate">
              <p className="text-sm font-semibold text-slate-200 truncate">{user?.username}</p>
              <p className="text-xs text-slate-500 truncate capitalize">{user?.role || 'Member'}</p>
            </div>
          </div>
          <button onClick={logout} className="p-2 text-slate-500 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition-colors shrink-0">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* 2. MAIN CHAT AREA */}
      <div className="flex-1 flex flex-col h-full min-h-0 min-w-0 max-h-full bg-slate-950/30 relative z-10 overflow-hidden">
        
        {/* Header */}
        <div className="h-16 shrink-0 border-b border-slate-800 flex items-center justify-between px-4 lg:px-6 bg-slate-950 backdrop-blur-none gap-2 sm:gap-4 z-20">
          <div className="flex items-center gap-3 overflow-hidden min-w-0 shrink-0 max-w-[180px] sm:max-w-[240px]">
            <button onClick={() => setIsLeftSidebarOpen(true)} className="lg:hidden p-1.5 -ml-1 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg">
              <Menu className="w-5 h-5" />
            </button>
            {activeRoom && (
              <div className="truncate">
                <h1 className="font-semibold text-slate-100 flex items-center gap-2 truncate text-sm md:text-base">
                  {activeRoom.adminId ? <Shield className="w-4 h-4 text-teal-400" /> : <Hash className="w-4 h-4 text-slate-400" />}
                  {activeRoom.name}
                </h1>
              </div>
            )}
          </div>

          {/* Title Bar Message Search */}
          <div className="flex-1 max-w-xs sm:max-w-sm md:max-w-md mx-2">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-500" />
              <input
                type="text"
                placeholder={activeRoom ? `Search messages in #${activeRoom.name}...` : "Search messages..."}
                value={messageSearchQuery}
                onChange={(e) => setMessageSearchQuery(e.target.value)}
                className="w-full bg-slate-900/90 border border-slate-800 rounded-lg pl-9 pr-8 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-teal-500/50 transition-colors"
              />
              {messageSearchQuery && (
                <button
                  onClick={() => setMessageSearchQuery('')}
                  className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-200 text-xs px-1"
                  title="Clear message search"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 md:gap-3 shrink-0">
            {/* Language Selector */}
            <div className="relative flex items-center bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 md:py-1.5 hover:border-slate-700 transition-colors">
              <Globe className="w-3.5 h-3.5 text-slate-400 mr-2 hidden sm:block" />
              <select
                value={selectedLanguage}
                onChange={(e) => setSelectedLanguage(e.target.value)}
                className="bg-transparent text-slate-300 text-[10px] md:text-xs font-medium focus:outline-none cursor-pointer w-20 md:w-auto"
              >
                {LANGUAGES.map(lang => <option key={lang.code} value={lang.code} className="bg-slate-900">{lang.name}</option>)}
              </select>
            </div>

            {/* Notifications Toggle */}
            <div className="relative">
              <button 
                onClick={() => setShowNotificationDropdown(!showNotificationDropdown)}
                className={`relative p-1.5 md:p-2 rounded-lg transition-colors border ${showNotificationDropdown ? 'bg-teal-500/10 border-teal-500/20 text-teal-400' : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-800'}`}
                title="Notifications"
              >
                <Bell className="w-4 h-4 md:w-5 md:h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {/* Notification Dropdown */}
              {showNotificationDropdown && (
                <div className="absolute right-0 mt-2 w-72 md:w-80 bg-slate-900 border border-slate-800 rounded-xl shadow-2xl z-50 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-slate-950/50">
                    <span className="font-semibold text-slate-200 text-sm">Notifications</span>
                    {notifications.length > 0 && (
                      <button onClick={clearAllNotifications} className="text-xs text-teal-400 hover:text-teal-300">Clear All</button>
                    )}
                  </div>
                  <div className="max-h-64 overflow-y-auto scrollbar-thin">
                    {notifications.length === 0 ? (
                      <div className="p-4 text-center text-sm text-slate-500">No notifications</div>
                    ) : (
                      notifications.map(notif => (
                        <div 
                          key={notif._id} 
                          onClick={() => { if(!notif.read) markAsRead(notif._id); }}
                          className={`p-3 border-b border-slate-800/50 hover:bg-slate-800/50 cursor-pointer transition-colors ${!notif.read ? 'bg-slate-800/30' : ''}`}
                        >
                          <div className="flex justify-between items-start mb-1">
                            <span className="text-sm text-slate-200">{notif.message}</span>
                            {!notif.read && <span className="w-2 h-2 rounded-full bg-teal-500 mt-1 shrink-0"></span>}
                          </div>
                          <span className="text-[10px] text-slate-500">
                            {new Date(notif.createdAt).toLocaleString()}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Right Sidebar Toggle (Room Info) */}
            <button 
              onClick={() => setIsRightSidebarOpen(!isRightSidebarOpen)}
              className={`p-1.5 md:p-2 rounded-lg transition-colors border ${isRightSidebarOpen ? 'bg-teal-500/10 border-teal-500/20 text-teal-400' : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-800'}`}
              title="Room Info"
            >
              <Info className="w-4 h-4 md:w-5 md:h-5" />
            </button>
          </div>
        </div>

        {/* Real-time Channel Notification Banner */}
        {channelAlert && (
          <div className="shrink-0 bg-teal-500/20 border-b border-teal-500/30 text-teal-300 px-4 py-2.5 text-xs flex items-center justify-between animate-fadeIn z-10">
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-teal-400 shrink-0" />
              <span>{channelAlert}</span>
            </div>
            <button onClick={() => setChannelAlert(null)} className="text-teal-400 hover:text-teal-200 text-xs px-2 py-0.5 rounded">✕</button>
          </div>
        )}

        {/* Message Feed */}
        <div ref={messageFeedRef} className="flex-1 min-h-0 overflow-y-auto px-4 py-6 md:px-8 space-y-6 scrollbar-thin overscroll-contain">
          {messageSearchQuery && (
            <div className="bg-slate-900/90 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 flex items-center justify-between mb-4 shadow-sm">
              <span className="flex items-center gap-2">
                <Search className="w-3.5 h-3.5 text-teal-400" />
                <span>Found <strong className="text-teal-300">{filteredMessages.length}</strong> matching message{filteredMessages.length === 1 ? '' : 's'}</span>
              </span>
              <button onClick={() => setMessageSearchQuery('')} className="text-teal-400 hover:text-teal-300 font-medium">
                Clear
              </button>
            </div>
          )}
          {filteredMessages.map((msg, index) => {
            const isSelf = msg.senderId === (user?.id || user?._id);
            const msgKey = msg._id || index;
            return (
              <div key={msgKey} className={`flex gap-3 max-w-[90%] lg:max-w-[75%] group ${isSelf ? 'ml-auto flex-row-reverse' : 'mr-auto'}`}>
                <div 
                  onClick={() => setVisibleUsernameMsgId(visibleUsernameMsgId === msgKey ? null : msgKey)}
                  className={`w-8 h-8 rounded-lg shrink-0 flex items-center justify-center text-white font-bold text-xs cursor-pointer hover:opacity-80 transition-opacity ${getAvatarGradient(msg.senderUsername)}`}
                  title="Click to show username"
                >
                  {msg.senderUsername ? msg.senderUsername.substring(0, 2).toUpperCase() : '??'}
                </div>
                <div className={`flex flex-col ${isSelf ? 'items-end' : 'items-start'}`}>
                  {!isSelf && visibleUsernameMsgId === msgKey && (
                    <span className="text-[11px] text-slate-400 font-medium mb-1 ml-1 animate-in fade-in slide-in-from-bottom-1 duration-200">
                      {msg.senderUsername}
                    </span>
                  )}
                  
                  <div className={`px-4 py-2.5 rounded-2xl text-[14px] leading-relaxed transition-all relative group-hover:shadow-md ${
                    isSelf 
                      ? 'bg-gradient-to-br from-blue-600 to-indigo-600 shadow-md shadow-blue-500/20 text-white rounded-tr-sm' 
                      : 'bg-slate-800 border border-slate-700/50 text-slate-200 rounded-tl-sm'
                  }`}>
                    <p className="whitespace-pre-wrap font-medium">
                      {selectedLanguage !== 'original' && translatedMessages[`${msg._id || msg.timestamp}_${selectedLanguage}`]
                        ? translatedMessages[`${msg._id || msg.timestamp}_${selectedLanguage}`]
                        : msg.message
                      }
                    </p>
                    {selectedLanguage !== 'original' && translatedMessages[`${msg._id || msg.timestamp}_${selectedLanguage}`] && (
                      <div className="text-[9px] text-teal-300 font-bold mt-1 opacity-80 flex items-center gap-1">
                        <Globe className="w-3 h-3" /> Translated
                      </div>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-500 mt-1 mx-1 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>
            );
          })}
          {filteredMessages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-slate-500 p-8 text-center space-y-3">
              <div className="w-12 h-12 bg-slate-900 rounded-2xl flex items-center justify-center border border-slate-800">
                {messageSearchQuery ? <Search className="w-6 h-6 text-slate-400" /> : <MessageCircle className="w-6 h-6 text-slate-400" />}
              </div>
              {messageSearchQuery ? (
                <>
                  <p className="text-sm font-medium text-slate-300">No messages found matching &ldquo;{messageSearchQuery}&rdquo;</p>
                  <button onClick={() => setMessageSearchQuery('')} className="text-xs text-teal-400 hover:underline">
                    Clear message search
                  </button>
                </>
              ) : (
                <p className="text-sm">No messages yet. Say hello!</p>
              )}
            </div>
          )}
          <div ref={messageEndRef} />
        </div>

        {/* Input Area */}
        <div className="shrink-0 p-4 md:p-6 bg-slate-950/60 backdrop-blur-md border-t border-slate-800/50 z-20">
          <div className="max-w-5xl mx-auto">
            {/* Typing Indicator */}
            <div className="h-5 flex items-center pl-2 mb-1.5">
              {Object.keys(typingUsers).length > 0 && (
                <span className="text-[11px] text-slate-500 flex items-center gap-1.5">
                  <span className="font-semibold text-teal-400">{Object.keys(typingUsers).join(', ')}</span> is typing
                  <span className="flex gap-0.5 ml-1">
                    <span className="w-1 h-1 bg-teal-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-1 h-1 bg-teal-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-1 h-1 bg-teal-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </span>
                </span>
              )}
            </div>
            
            <div className="relative">
              {showEmojiPicker && (
                <div className="absolute bottom-full right-12 mb-4 z-50 shadow-2xl">
                  <EmojiPicker 
                    onEmojiClick={(emojiData) => setInputText(prev => prev + emojiData.emoji)} 
                    theme="dark" 
                    searchDisabled={true}
                    skinTonesDisabled={true}
                  />
                </div>
              )}
              <form onSubmit={handleSendMessage} className="bg-slate-900/80 backdrop-blur-md border border-slate-700/50 focus-within:border-teal-400 focus-within:shadow-[0_0_15px_rgba(20,184,166,0.15)] rounded-2xl transition-all flex items-center gap-2 p-1.5 md:p-2">
              <input
                type="text"
                value={inputText}
                onChange={handleInputChange}
                placeholder={activeRoom ? `Message #${activeRoom.name}...` : 'Select a channel'}
                disabled={!activeRoom}
                className="flex-1 bg-transparent border-none text-slate-200 placeholder-slate-500 focus:outline-none text-sm px-2 py-2"
              />
              <div className="flex items-center gap-1 shrink-0">
                <button type="button" onClick={() => setShowEmojiPicker(!showEmojiPicker)} className="p-2 text-slate-400 hover:text-teal-400 hover:bg-slate-800 rounded-lg transition-colors hidden sm:block"><Smile className="w-5 h-5" /></button>
                <button
                  type="submit"
                  disabled={!inputText.trim() || !activeRoom}
                  className="p-2.5 bg-teal-600 hover:bg-teal-500 disabled:opacity-50 disabled:hover:bg-teal-600 text-white rounded-lg hover:-translate-y-0.5 shadow-[0_0_15px_rgba(20,184,166,0.3)] hover:shadow-[0_0_20px_rgba(20,184,166,0.5)] transition-all flex items-center justify-center"
                >
                  <Send className="w-4 h-4 ml-0.5" />
                </button>
              </div>
            </form>
            </div>
          </div>
        </div>
      </div>

      {/* 3. RIGHT SIDEBAR (Room Details) */}
      {isRightSidebarOpen && (
        <div className="lg:hidden fixed inset-0 bg-slate-950/80 z-30 backdrop-blur-sm" onClick={() => setIsRightSidebarOpen(false)} />
      )}
      <div className={`w-80 h-full max-h-full bg-slate-900/20 backdrop-blur-sm border-l border-slate-800/50 flex flex-col shrink-0 z-40 fixed right-0 lg:relative transition-transform duration-300 overflow-hidden ${isRightSidebarOpen ? 'translate-x-0' : 'translate-x-full'} ${!isRightSidebarOpen ? 'lg:hidden' : 'lg:flex'}`}>
        
        {/* Header */}
        <div className="h-16 flex items-center justify-between px-5 border-b border-slate-800 shrink-0">
          <span className="font-semibold text-slate-200">Room Details</span>
          <button onClick={() => setIsRightSidebarOpen(false)} className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {activeRoom ? (
          <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-6 scrollbar-thin overscroll-contain">
            
            {/* Room Overview */}
            <div className="text-center space-y-3">
              <div className="w-16 h-16 mx-auto bg-slate-800 rounded-2xl border border-slate-700 flex items-center justify-center">
                {activeRoom.adminId ? <Shield className="w-8 h-8 text-teal-400" /> : <Hash className="w-8 h-8 text-slate-400" />}
              </div>
              <div>
                <h2 className="font-bold text-slate-100 text-lg">{activeRoom.name}</h2>
                <p className="text-xs text-slate-400 mt-1">{activeRoom.description || 'No description provided.'}</p>
              </div>
            </div>

            {/* Manage Access Section (Admin only) */}
            {activeRoom.adminId && (
              <div className="bg-slate-950/50 rounded-xl border border-slate-800 p-4">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Shield className="w-3.5 h-3.5" /> Manage Access
                </h3>
                
                {activeRoom.adminId === (user?.id || user?._id) ? (
                  <form onSubmit={handleAuthorizeUser} className="space-y-3">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={inviteUsername}
                        onChange={(e) => setInviteUsername(e.target.value)}
                        placeholder="Username"
                        className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-teal-500"
                        required
                      />
                      <button type="submit" className="bg-teal-600 hover:bg-teal-500 text-white px-3 py-2 rounded-lg text-xs font-medium transition-colors">
                        Add
                      </button>
                    </div>
                    {inviteError && <div className="text-[10px] text-rose-400 flex items-center gap-1"><AlertCircle className="w-3 h-3" />{inviteError}</div>}
                    {inviteSuccess && <div className="text-[10px] text-emerald-400 flex items-center gap-1"><Check className="w-3 h-3" />{inviteSuccess}</div>}
                  </form>
                ) : (
                  <p className="text-[11px] text-slate-500 italic">Only the channel admin can manage access.</p>
                )}
              </div>
            )}

            {/* Member List */}
            <div>
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3 flex items-center justify-between">
                Members
                <span className="bg-slate-800 text-slate-300 px-2 py-0.5 rounded-full text-[10px]">{roomMembers.authorized?.length + (roomMembers.admin ? 1 : 0) || 0}</span>
              </h3>
              <div className="space-y-2">
                {roomMembers.admin && (
                  <div className="flex items-center gap-3 p-2 rounded-lg bg-slate-950/30 border border-slate-800/50">
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-bold text-white ${getAvatarGradient(roomMembers.admin.username)}`}>
                      {roomMembers.admin.username.substring(0,2).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-200 truncate">{roomMembers.admin.username}</p>
                      <p className="text-[10px] text-teal-400 font-semibold">Admin</p>
                    </div>
                  </div>
                )}
                {roomMembers.authorized && roomMembers.authorized.map(member => (
                  <div key={member.id || member._id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-800/50 transition-colors cursor-default">
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-bold text-white ${getAvatarGradient(member.username)}`}>
                      {member.username.substring(0,2).toUpperCase()}
                    </div>
                    <p className="text-sm font-medium text-slate-300 truncate">{member.username}</p>
                  </div>
                ))}
              </div>
            </div>

          </div>
        ) : (
          <div className="p-5 text-center text-sm text-slate-500">Select a room to view details</div>
        )}
      </div>

      {/* CREATE ROOM MODAL */}
      {showCreateRoomModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-xl p-6">
            <h2 className="text-lg font-bold text-slate-100 mb-1">Create Channel</h2>
            <p className="text-xs text-slate-400 mb-5">Start a new discussion space.</p>
            {roomError && <div className="mb-4 p-3 bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs rounded-lg">{roomError}</div>}
            
            <form onSubmit={handleCreateRoom} className="space-y-4">
              <div>
                <label className="block text-slate-300 text-xs font-semibold mb-1.5">Channel Name</label>
                <input
                  type="text"
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-200 text-sm focus:outline-none focus:border-teal-500"
                  required
                />
              </div>
              <div>
                <label className="block text-slate-300 text-xs font-semibold mb-1.5">Description</label>
                <input
                  type="text"
                  value={newRoomDesc}
                  onChange={(e) => setNewRoomDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-200 text-sm focus:outline-none focus:border-teal-500"
                />
              </div>
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="privateCheck"
                  checked={newRoomIsPrivate}
                  onChange={(e) => setNewRoomIsPrivate(e.target.checked)}
                  className="w-4 h-4 rounded text-teal-500 bg-slate-950 border-slate-700 focus:ring-teal-500"
                />
                <label htmlFor="privateCheck" className="text-sm text-slate-300 cursor-pointer">Private Group Channel 🔒</label>
              </div>
              {newRoomIsPrivate && (
                <div>
                  <label className="block text-slate-300 text-xs font-semibold mb-1.5">Add Members (optional, comma-separated usernames)</label>
                  <input
                    type="text"
                    value={newRoomMembers}
                    onChange={(e) => setNewRoomMembers(e.target.value)}
                    placeholder="e.g. alice, bob"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-200 text-sm focus:outline-none focus:border-teal-500"
                  />
                </div>
              )}
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800 mt-2">
                <button type="button" onClick={() => setShowCreateRoomModal(false)} className="px-4 py-2 text-sm text-slate-400 hover:text-slate-200 font-medium">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-lg text-sm font-medium transition-colors">Create</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
