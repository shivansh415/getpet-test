import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, Animated, StyleSheet, StatusBar, Alert } from 'react-native';

import { supabase } from './src/lib/supabase';
import { registerPushToken } from './src/lib/push';

import LoginScreen        from './src/screens/LoginScreen';
import OnboardingScreen   from './src/screens/OnboardingScreen';
import HomeScreen         from './src/screens/HomeScreen';
import BreederHomeScreen  from './src/screens/BreederHomeScreen';
import SearchScreen       from './src/screens/SearchScreen';
import SavedScreen        from './src/screens/SavedScreen';
import AIChatScreen       from './src/screens/AIChatScreen';
import ProfileScreen      from './src/screens/ProfileScreen';
import ListingDetail      from './src/screens/ListingDetail';
import SubscriptionScreen from './src/screens/SubscriptionScreen';
import ContactRevealed    from './src/screens/ContactRevealed';
import BreederProfile     from './src/screens/BreederProfile';
import AddListingScreen      from './src/screens/AddListingScreen';
import GetVerifiedScreen     from './src/screens/GetVerifiedScreen';
import EditProfileScreen     from './src/screens/EditProfileScreen';
import LegalScreen           from './src/screens/LegalScreen';
import ChatScreen            from './src/screens/ChatScreen';
import MessagesScreen        from './src/screens/MessagesScreen';

// ─── Bottom Tab Bars ──────────────────────────────────────────────────────────
const BUYER_TABS = [
  { key: 'home',    label: 'Home',      icon: '🏠' },
  { key: 'search',  label: 'Search',    icon: '🔍' },
  { key: 'chat',    label: 'AI Chat',   icon: '💬' },
  { key: 'saved',   label: 'Saved',     icon: '❤️'  },
  { key: 'profile', label: 'Profile',   icon: '👤' },
];

const BREEDER_TABS = [
  { key: 'home',    label: 'Dashboard', icon: '📊' },
  { key: 'search',  label: 'Explore',   icon: '🔍' },
  { key: 'chat',    label: 'AI Chat',   icon: '💬' },
  { key: 'saved',   label: 'Saved',     icon: '❤️'  },
  { key: 'profile', label: 'Profile',   icon: '👤' },
];

function BottomTabBar({ activeTab, onTabPress, role }) {
  const tabs        = role === 'breeder' ? BREEDER_TABS : BUYER_TABS;
  const activeColor = role === 'breeder' ? '#c8a84a' : '#72e85c';
  return (
    <View style={[tb.bar, role === 'breeder' && tb.barBreeder]}>
      {tabs.map(tab => {
        const active = activeTab === tab.key;
        return (
          <TouchableOpacity
            key={tab.key}
            style={tb.tab}
            onPress={() => onTabPress(tab.key)}
            activeOpacity={0.7}
          >
            <Text style={[tb.icon, active && { opacity: 1 }]}>{tab.icon}</Text>
            <Text style={[tb.label, active && { color: activeColor }]}>{tab.label}</Text>
            {active && <View style={[tb.dot, { backgroundColor: activeColor }]} />}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const tb = StyleSheet.create({
  bar:        { flexDirection: 'row', backgroundColor: '#0f1210', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.07)', paddingBottom: 24, paddingTop: 10 },
  barBreeder: { borderTopColor: 'rgba(200,168,74,0.15)' },
  tab:        { flex: 1, alignItems: 'center', gap: 3, position: 'relative' },
  icon:       { fontSize: 20, opacity: 0.45 },
  label:      { fontSize: 10, color: '#7a8a7a', fontWeight: '500' },
  dot:        { position: 'absolute', bottom: -6, width: 4, height: 4, borderRadius: 2 },
});

// ─── Main App ────────────────────────────────────────────────────────────────
export default function App() {
  const [splashDone,  setSplashDone]  = useState(false);

  // Auth state
  const [session,      setSession]      = useState(null);
  const [authReady,    setAuthReady]    = useState(false);
  const [profile,      setProfile]      = useState(null);   // row in public.users
  const [profileState, setProfileState] = useState('idle'); // idle | loading | missing | ready

  // Navigation state
  const [activeTab,   setActiveTab]   = useState('home');
  const [screenStack, setScreenStack] = useState([]);
  const [dashboardRefresh, setDashboardRefresh] = useState(0);

  const fadeAnim  = React.useRef(new Animated.Value(0)).current;
  const scaleAnim = React.useRef(new Animated.Value(0.85)).current;
  const barAnim   = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(fadeAnim,  { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.spring(scaleAnim, { toValue: 1, friction: 6,   useNativeDriver: true }),
      ]),
      Animated.timing(barAnim, { toValue: 1, duration: 1200, useNativeDriver: false }),
    ]).start(() => {
      setTimeout(() => setSplashDone(true), 400);
    });
  }, []);

  // ── Restore session & listen for auth changes ──
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });
    return () => subscription.unsubscribe();
  }, []);

  // ── Load the user's profile row whenever the signed-in user changes ──
  useEffect(() => {
    if (!session?.user) {
      setProfile(null);
      setProfileState('idle');
      return;
    }
    let cancelled = false;
    setProfileState('loading');
    (async () => {
      // Read the user's own full row via a SECURITY DEFINER RPC. A plain
      // select('*') is denied because email/phone aren't column-granted to
      // the authenticated role (PII lockdown).
      const { data, error } = await supabase.rpc('get_my_profile');
      if (cancelled) return;
      const row = Array.isArray(data) ? data[0] : data;
      if (error) {
        console.warn('Profile load failed:', error.message);
        setProfileState('missing');
        return;
      }
      if (row) {
        setProfile(row);
        setProfileState('ready');
        registerPushToken(row.id);
      } else {
        setProfileState('missing'); // first login → onboarding creates the row
      }
    })();
    return () => { cancelled = true; };
  }, [session?.user?.id]);

  // ── Navigate ──
  const navigate = (screenName, params = {}) => {
    const tabNames = ['home', 'search', 'chat', 'saved', 'profile'];
    if (tabNames.includes(screenName)) {
      setActiveTab(screenName);
      setScreenStack([]);
    } else {
      setScreenStack(prev => [...prev, { screen: screenName, params }]);
    }
  };

  // ── First login: role picked → create the profile row ──
  const handleOnboardingComplete = async (selectedRole) => {
    const authUser = session?.user;
    if (!authUser) return;
    // Profile writes go through a SECURITY DEFINER RPC — a direct upsert is
    // denied because email/phone aren't column-granted to the authenticated
    // role (PII lockdown) and ON CONFLICT needs table SELECT.
    const name = authUser.email ? authUser.email.split('@')[0] : 'Pet Lover';
    const { data, error } = await supabase.rpc('upsert_my_profile', { p_name: name, p_role: selectedRole });
    if (error) {
      Alert.alert('Something went wrong', 'Could not save your profile. Please try again.\n\n' + error.message);
      return;
    }
    setProfile(Array.isArray(data) ? data[0] : data);
    setProfileState('ready');
    setActiveTab('home');
    setScreenStack([]);
    registerPushToken(authUser.id);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setActiveTab('home');
    setScreenStack([]);
  };

  const handleSwitchRole = async (newRole) => {
    setProfile(p => (p ? { ...p, role: newRole } : p));
    setActiveTab('home');
    const { error } = await supabase.rpc('upsert_my_profile', {
      p_name: profile?.name || 'Pet Lover',
      p_role: newRole,
      p_city: profile?.city || null,
      p_phone: profile?.phone || null,
    });
    if (error) console.warn('Role switch failed to save:', error.message);
  };

  const user = profile
    ? { id: profile.id, email: profile.email, phone: profile.phone, name: profile.name, city: profile.city, created_at: profile.created_at }
    : null;
  const role = profile?.role === 'breeder' ? 'breeder' : 'buyer';

  // ── SPLASH (also covers auth restore & profile load) ──
  if (!splashDone || !authReady || profileState === 'loading') {
    return (
      <View style={s.splash}>
        <StatusBar barStyle="light-content" backgroundColor="#080a09" />
        <Animated.View style={[s.splashContent, { opacity: fadeAnim, transform: [{ scale: scaleAnim }] }]}>
          <View style={s.logoBox}>
            <Text style={s.paw}>🐾</Text>
          </View>
          <View style={s.nameRow}>
            <Text style={s.nameGet}>Get</Text>
            <Text style={s.namePet}>Pet</Text>
          </View>
          <Text style={s.tagline}>GET YOUR NEW FAMILY MEMBER NOW !!!</Text>
          <View style={s.barTrack}>
            <Animated.View style={[s.barFill, {
              width: barAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
            }]} />
          </View>
        </Animated.View>
      </View>
    );
  }

  // ── LOGIN ──
  if (!session) {
    return <LoginScreen />;
  }

  // ── ONBOARDING (first login only — picks role, creates profile) ──
  if (profileState !== 'ready') {
    return <OnboardingScreen onComplete={handleOnboardingComplete} />;
  }

  // ── MAIN APP ──
  const showTabs = screenStack.length === 0;

  let currentScreen = null;
  let currentParams = {};
  if (screenStack.length > 0) {
    const top = screenStack[screenStack.length - 1];
    currentScreen = top.screen;
    currentParams = top.params;
  }

  const renderDetailScreen = () => {
    switch (currentScreen) {
      case 'listingDetail':
        return <ListingDetail listing={currentParams.listing} navigate={navigate} user={user} />;
      case 'subscription':
        return <SubscriptionScreen listing={currentParams.listing} navigate={navigate} user={user} />;
      case 'contactRevealed':
        return <ContactRevealed listing={currentParams.listing} navigate={navigate} user={user} />;
      case 'breederProfile':
        return <BreederProfile listing={currentParams.listing} navigate={navigate} user={user} />;
      case 'addListing':
        return (
          <AddListingScreen
            navigate={navigate}
            user={user}
            listing={currentParams.listing}
            onPublished={() => setDashboardRefresh(n => n + 1)}
          />
        );
      case 'getVerified':
        return <GetVerifiedScreen navigate={navigate} user={user} />;
      case 'editProfile':
        return (
          <EditProfileScreen
            navigate={navigate}
            user={user}
            role={role}
            onProfileUpdated={(row) => setProfile(row)}
            onAccountDeleted={handleLogout}
          />
        );
      case 'legal':
        return <LegalScreen navigate={navigate} doc={currentParams.doc} />;
      case 'messages':
        return <MessagesScreen navigate={navigate} user={user} />;
      case 'chat':
        return (
          <ChatScreen
            navigate={navigate}
            user={user}
            otherUserId={currentParams.otherUserId}
            otherName={currentParams.otherName}
            listingId={currentParams.listingId}
          />
        );
      default:
        return null;
    }
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'home':
        return role === 'breeder'
          ? <BreederHomeScreen key={dashboardRefresh} navigate={navigate} user={user} />
          : <HomeScreen navigate={navigate} user={user} />;
      case 'search':
        return <SearchScreen navigate={navigate} user={user} />;
      case 'chat':
        return <AIChatScreen navigate={navigate} />;
      case 'saved':
        return <SavedScreen navigate={navigate} user={user} />;
      case 'profile':
        return (
          <ProfileScreen
            navigate={navigate}
            user={user}
            role={role}
            onLogout={handleLogout}
            onSwitchRole={handleSwitchRole}
          />
        );
      default:
        return role === 'breeder'
          ? <BreederHomeScreen key={dashboardRefresh} navigate={navigate} user={user} />
          : <HomeScreen navigate={navigate} user={user} />;
    }
  };

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" backgroundColor="#080a09" />
      {!showTabs ? (
        <View style={{ flex: 1 }}>{renderDetailScreen()}</View>
      ) : (
        <View style={{ flex: 1 }}>
          <View style={{ flex: 1 }}>{renderTabContent()}</View>
          <BottomTabBar
            activeTab={activeTab}
            onTabPress={(tab) => navigate(tab)}
            role={role}
          />
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root:          { flex: 1, backgroundColor: '#080a09' },
  splash:        { flex: 1, backgroundColor: '#080a09', alignItems: 'center', justifyContent: 'center' },
  splashContent: { alignItems: 'center', paddingHorizontal: 40 },
  logoBox: {
    width: 88, height: 88, borderRadius: 26,
    backgroundColor: '#111a12', borderWidth: 1,
    borderColor: 'rgba(114,232,92,0.25)',
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 24, shadowColor: '#72e85c',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4, shadowRadius: 20, elevation: 10,
  },
  paw:      { fontSize: 42 },
  nameRow:  { flexDirection: 'row', alignItems: 'baseline', marginBottom: 10 },
  nameGet:  { fontSize: 52, fontWeight: '700', color: '#eef2ee', letterSpacing: -1.5 },
  namePet:  { fontSize: 52, fontWeight: '700', color: '#72e85c', letterSpacing: -1.5 },
  tagline:  { fontSize: 11, color: '#7a8a7a', letterSpacing: 0.5, textAlign: 'center', marginBottom: 52 },
  barTrack: { width: 56, height: 3, backgroundColor: '#2e382e', borderRadius: 2, overflow: 'hidden' },
  barFill:  { height: '100%', backgroundColor: '#72e85c', borderRadius: 2 },
});
