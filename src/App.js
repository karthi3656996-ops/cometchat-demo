import React, { useEffect, useState } from 'react';
import { CometChat } from '@cometchat/chat-sdk-javascript';
import {
  CometChatUIKit,
  UIKitSettingsBuilder,
  CometChatConversations,
  CometChatUsers,
  CometChatMessageHeader,
  CometChatMessageList,
  CometChatMessageComposer,
} from '@cometchat/chat-uikit-react';
import './App.css';

function App() {
  const [isInitialized, setIsInitialized] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [activeTab, setActiveTab] = useState('conversations'); // 'conversations' or 'users'
  const [currentUser, setCurrentUser] = useState(null);
  const [usernameInput, setUsernameInput] = useState('');

  useEffect(() => {
    initializeCometChat();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const initializeCometChat = async () => {
    try {
      const appID = process.env.REACT_APP_COMETCHAT_APP_ID;
      const region = process.env.REACT_APP_COMETCHAT_REGION;
      const authKey = process.env.REACT_APP_COMETCHAT_AUTH_KEY;

      if (!appID || !region || !authKey) {
        console.error('Missing CometChat credentials in .env');
        setIsInitialized(true); // Allow init to proceed even without credentials for testing
        return;
      }

      // Check if already initialized to prevent StrictMode duplicate init errors
      if (typeof CometChat.isInitialized === 'function' && CometChat.isInitialized()) {
        console.log('CometChat is already initialized');
        setIsInitialized(true);
        // Also check if already logged in
        const loggedInUser = await CometChatUIKit.getLoggedinUser();
        if (loggedInUser) {
          setCurrentUser(loggedInUser);
          setIsLoggedIn(true);
          console.log('Auto-logged in as:', loggedInUser.getName());
        }
        return;
      }

      // Initialize CometChat UIKit
      const uiKitSettings = new UIKitSettingsBuilder()
        .setAppId(appID)
        .setRegion(region)
        .setAuthKey(authKey)
        .subscribePresenceForAllUsers()
        .build();

      await CometChatUIKit.init(uiKitSettings);
      console.log('CometChat UIKit initialized');

      // Create demo users if they don't exist (fire and forget)
      createDemoUser('alice', 'Alice');
      createDemoUser('bob', 'Bob');

      // Check if already logged in
      const loggedInUser = await CometChatUIKit.getLoggedinUser();
      if (loggedInUser) {
        setCurrentUser(loggedInUser);
        setIsLoggedIn(true);
        console.log('Auto-logged in as:', loggedInUser.getName());
      }

      setIsInitialized(true);
    } catch (error) {
      console.error('CometChat initialization error:', error);
      setIsInitialized(true); // Continue anyway
    }
  };

  const createDemoUser = async (uid, name) => {
    try {
      const authKey = process.env.REACT_APP_COMETCHAT_AUTH_KEY;
      const user = new CometChat.User(uid);
      user.setName(name);
      await CometChat.createUser(user, authKey);
      console.log('Demo user created:', name);
    } catch (error) {
      if (error.code === 'ERR_UID_ALREADY_EXISTS') {
        console.log('Demo user already exists:', name);
      } else {
        console.error('Error creating demo user:', error);
      }
    }
  };

  const handleLogin = async (userId) => {
    if (!userId || !userId.trim()) {
      alert("Please enter a username or display name.");
      return;
    }
    
    // Clean UID: lowercase, keep only alphanumeric, hyphens, and underscores
    const cleanUid = userId.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (!cleanUid) {
      alert("Invalid characters in username. Please use letters, numbers, hyphens, or underscores.");
      return;
    }

    try {
      // Try standard login
      const user = await CometChatUIKit.login(cleanUid);
      setCurrentUser(user);
      setIsLoggedIn(true);
      console.log('Logged in as:', user.getName());
    } catch (error) {
      console.log('Login failed, attempting to register user. Error:', error);
      // If user doesn't exist, register them
      if (error.code === 'ERR_UID_NOT_FOUND' || error.code === 'ERR_LOGIN_FAILED' || error.message?.includes('not found')) {
        try {
          console.log('Registering user in CometChat:', cleanUid);
          const newUser = new CometChat.User(cleanUid);
          newUser.setName(userId.trim()); // Original name as Display Name
          const authKey = process.env.REACT_APP_COMETCHAT_AUTH_KEY;
          await CometChat.createUser(newUser, authKey);
          console.log('User registered successfully, logging in...');
          const user = await CometChatUIKit.login(cleanUid);
          setCurrentUser(user);
          setIsLoggedIn(true);
          console.log('Logged in as registered user:', user.getName());
        } catch (createError) {
          console.error('Registration failed:', createError);
          alert('Onboarding failed: ' + createError.message);
        }
      } else {
        alert('Login failed: ' + error.message);
      }
    }
  };

  const handleLogout = async () => {
    try {
      await CometChatUIKit.logout();
      setCurrentUser(null);
      setIsLoggedIn(false);
      setSelectedConversation(null);
      console.log('Logged out');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const handleConversationSelect = (item) => {
    console.log('handleConversationSelect called with:', item);
    if (!item) return;

    let targetUser = undefined;
    let targetGroup = undefined;

    if (typeof item.getConversationWith === 'function') {
      const withEntity = item.getConversationWith();
      if (item.getConversationType() === 'user') {
        targetUser = withEntity;
      } else {
        targetGroup = withEntity;
      }
    } else if (typeof item.getGuid === 'function' || item.guid !== undefined) {
      targetGroup = item;
    } else if (typeof item.getUid === 'function' || item.uid !== undefined) {
      targetUser = item;
    } else {
      // Raw user object fallback
      targetUser = item;
    }

    setSelectedConversation({
      user: targetUser,
      group: targetGroup
    });
  };

  const startChatWithBob = async () => {
    try {
      const otherUserId = currentUser?.getUid() === 'alice' ? 'bob' : 'alice';
      const otherUserName = currentUser?.getUid() === 'alice' ? 'Bob' : 'Alice';
      
      const otherUser = await CometChat.getUser(otherUserId);
      if (otherUser) {
        handleConversationSelect(otherUser);
      } else {
        const mockUser = new CometChat.User(otherUserId);
        mockUser.setName(otherUserName);
        handleConversationSelect(mockUser);
      }
    } catch (error) {
      console.error('Error starting chat:', error);
      const otherUserId = currentUser?.getUid() === 'alice' ? 'bob' : 'alice';
      const otherUserName = currentUser?.getUid() === 'alice' ? 'Bob' : 'Alice';
      const mockUser = new CometChat.User(otherUserId);
      mockUser.setName(otherUserName);
      handleConversationSelect(mockUser);
    }
  };

  if (!isInitialized) {
    return (
      <div className="cometchat-root App" data-theme="dark">
        <div className="loading">
          <p>Initializing CometChat...</p>
        </div>
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="cometchat-root App" data-theme="dark">
        <div className="login-screen">
          <div className="login-container">
            <h1>CometChat GChat</h1>
            <p>Enter any username/display name to sign in or create a brand new account instantly.</p>
            
            <div className="login-input-group">
              <input
                type="text"
                placeholder="Enter your name or username..."
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleLogin(usernameInput);
                }}
                className="login-input"
              />
              <button className="login-btn submit-btn" onClick={() => handleLogin(usernameInput)}>
                Sign In / Register
              </button>
            </div>

            <div className="divider">
              <span>OR QUICK DEMO</span>
            </div>

            <div className="login-buttons-row">
              <button className="login-btn alice-btn-quick" onClick={() => handleLogin('alice')}>
                Alice
              </button>
              <button className="login-btn bob-btn-quick" onClick={() => handleLogin('bob')}>
                Bob
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="cometchat-root App" data-theme="dark">
      <div className="chat-container">
        <div className="conversations-panel">
          <div className="panel-header">
            <h2>Chat</h2>
            <button className="logout-btn" onClick={handleLogout}>
              Logout ({currentUser?.getName()})
            </button>
          </div>
          <div className="tabs">
            <button
              className={`tab-button ${activeTab === 'conversations' ? 'active' : ''}`}
              onClick={() => setActiveTab('conversations')}
            >
              Conversations
            </button>
            <button
              className={`tab-button ${activeTab === 'users' ? 'active' : ''}`}
              onClick={() => setActiveTab('users')}
            >
              Users
            </button>
          </div>

          {activeTab === 'conversations' && (
            <CometChatConversations onItemClick={handleConversationSelect} />
          )}
          {activeTab === 'users' && (
            <>
              <div className="quick-action">
                <button className="bob-chat-btn" onClick={startChatWithBob}>
                  💬 Chat with {currentUser?.getUid() === 'alice' ? 'Bob' : 'Alice'}
                </button>
              </div>
              <CometChatUsers onItemClick={handleConversationSelect} />
            </>
          )}
        </div>
        <div className="messages-panel">
          {selectedConversation ? (
            <div className="messages-wrapper">
              <CometChatMessageHeader
                user={selectedConversation.user}
                group={selectedConversation.group}
              />
              <CometChatMessageList
                user={selectedConversation.user}
                group={selectedConversation.group}
              />
              <CometChatMessageComposer
                user={selectedConversation.user}
                group={selectedConversation.group}
              />
            </div>
          ) : (
            <div className="no-conversation">
              <p>Select a user to start chatting</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
