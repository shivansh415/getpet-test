import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, Animated, StyleSheet, StatusBar } from 'react-native';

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

// ─── Mock user for testing (matches Rajesh Kumar in Supabase users/breeders) ─
const TEST_USER = {
  id:    '11111111-1111-1111-1111-111111111111',
  email: 'rajesh@test.com',
  phone: '+919876543210',
  name:  'Rajesh Kumar',
};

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
  const [showSplash,  setShowSplash]  = useState(true);
  const [role,        setRole]        = useState(null);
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
      setTimeout(() => setShowSplash(false), 400);
    });
  }, []);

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

  const handleOnboardingComplete = (selectedRole) => {
    setRole(selectedRole);
    setActiveTab('home');
    setScreenStack([]);
  };

  // ── SPLASH ──
  if (showSplash) {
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

  // ── ONBOARDING ──
  if (!role) {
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
        return <ListingDetail listing={currentParams.listing} navigate={navigate} />;
      case 'subscription':
        return <SubscriptionScreen listing={currentParams.listing} navigate={navigate} user={TEST_USER} />;
      case 'contactRevealed':
        return <ContactRevealed listing={currentParams.listing} navigate={navigate} user={TEST_USER} />;
      case 'breederProfile':
        return <BreederProfile listing={currentParams.listing} navigate={navigate} />;
      case 'addListing':
        return (
          <AddListingScreen
            navigate={navigate}
            user={TEST_USER}
            onPublished={() => setDashboardRefresh(n => n + 1)}
          />
        );
      case 'getVerified':
        return <GetVerifiedScreen navigate={navigate} user={TEST_USER} />;
      default:
        return null;
    }
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'home':
        return role === 'breeder'
          ? <BreederHomeScreen key={dashboardRefresh} navigate={navigate} user={TEST_USER} />
          : <HomeScreen navigate={navigate} user={TEST_USER} />;
      case 'search':
        return <SearchScreen navigate={navigate} />;
      case 'chat':
        return <AIChatScreen navigate={navigate} />;
      case 'saved':
        return <SavedScreen navigate={navigate} />;
      case 'profile':
        return (
          <ProfileScreen
            navigate={navigate}
            user={TEST_USER}
            role={role}
            onLogout={() => { setRole(null); setActiveTab('home'); setScreenStack([]); }}
            onSwitchRole={(newRole) => { setRole(newRole); setActiveTab('home'); }}
          />
        );
      default:
        return role === 'breeder'
          ? <BreederHomeScreen key={dashboardRefresh} navigate={navigate} user={TEST_USER} />
          : <HomeScreen navigate={navigate} user={TEST_USER} />;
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