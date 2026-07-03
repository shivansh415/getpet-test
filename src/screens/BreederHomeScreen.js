import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, SafeAreaView, StatusBar, Image,
  RefreshControl, ActivityIndicator,
} from 'react-native';
import { supabase } from '../lib/supabase';

const RECENT_ACTIVITY = [
  { id: '1', action: 'Contact unlocked', pet: 'Max',   buyer: 'Ankit M.',  time: '2 hours ago', icon: '🔓' },
  { id: '2', action: 'New review ⭐⭐⭐⭐⭐', pet: 'Rocky', buyer: 'Sonia R.',  time: '5 hours ago', icon: '⭐' },
  { id: '3', action: 'Contact unlocked', pet: 'Bella', buyer: 'Dev K.',    time: '1 day ago',   icon: '🔓' },
  { id: '4', action: '18 buyers viewed your profile', pet: '', buyer: '', time: 'Today',       icon: '👁️' },
];

export default function BreederHomeScreen({ navigate, user }) {
  const [activeTab,    setActiveTab]    = useState('active');
  const [listings,     setListings]     = useState([]);
  const [allListings,  setAllListings]  = useState([]);
  const [breeder,      setBreeder]      = useState(null);
  const [loading,      setLoading]      = useState(true);
  const [refreshing,   setRefreshing]   = useState(false);
  const [verifyStatus, setVerifyStatus] = useState(null); // null | 'pending' | 'approved'

  const avatarLetter = user?.name?.[0] || user?.phone?.slice(-2) || 'B';

  const fetchMyListings = useCallback(async () => {
    try {
      const { data: breederData, error: breederErr } = await supabase
        .from('breeders')
        .select('id, name, verified, city, member_since')
        .eq('user_id', user?.id)
        .single();

      if (breederErr) throw breederErr;
      setBreeder(breederData);

      // Check verification request status
      const { data: verReq } = await supabase
        .from('verification_requests')
        .select('status')
        .eq('breeder_id', breederData.id)
        .order('submitted_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      setVerifyStatus(verReq?.status || null);

      const { data, error } = await supabase
        .from('listings')
        .select('id, name, breed, type, price, photos, status, is_new, created_at')
        .eq('breeder_id', breederData.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setAllListings(data || []);

      const statusFilter = activeTab === 'active' ? 'available'
        : activeTab === 'sold' ? 'sold' : 'draft';
      setListings((data || []).filter(l => l.status === statusFilter));
    } catch {
      setListings([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id, activeTab]);

  useEffect(() => {
    setLoading(true);
    fetchMyListings();
  }, [fetchMyListings]);

  const onRefresh = () => { setRefreshing(true); fetchMyListings(); };

  const activeCount = allListings.filter(l => l.status === 'available').length;

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#080a09" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#72e85c" colors={['#72e85c']} />
        }
      >

        {/* ── Header ── */}
        <View style={s.header}>
          <View>
            <Text style={s.greet}>Breeder Dashboard 🏠</Text>
            <Text style={s.title}>
              Hello, <Text style={s.titleGold}>{user?.name?.split(' ')[0] || 'Breeder'}</Text> 👋
            </Text>
          </View>
          <TouchableOpacity style={s.avatar} onPress={() => navigate('profile')}>
            <Text style={s.avatarTxt}>{avatarLetter}</Text>
          </TouchableOpacity>
        </View>

        {/* ── Verified strip ── */}
        <View style={s.verifiedStrip}>
          <Text style={s.verifiedIcon}>✓</Text>
          <Text style={s.verifiedTxt}>
            {breeder?.verified ? 'Verified Breeder · ID Confirmed' : 'Breeder Profile'}
            {breeder?.member_since ? ` · Since ${breeder.member_since}` : ''}
          </Text>
        </View>

        {/* ── Get Verified banner ── */}
        {!breeder?.verified && verifyStatus !== 'pending' && verifyStatus !== 'approved' && (
          <TouchableOpacity
            style={s.getVerifiedBanner}
            onPress={() => navigate('getVerified')}
            activeOpacity={0.85}
          >
            <View style={s.getVerifiedLeft}>
              <View style={s.blueTickSm}><Text style={s.blueTickSmTxt}>✓</Text></View>
              <View>
                <Text style={s.getVerifiedTitle}>Get Verified</Text>
                <Text style={s.getVerifiedSub}>Upload docs · Get the blue tick · Build trust</Text>
              </View>
            </View>
            <Text style={s.getVerifiedArrow}>→</Text>
          </TouchableOpacity>
        )}

        {/* ── Under review banner ── */}
        {!breeder?.verified && verifyStatus === 'pending' && (
          <View style={s.underReviewBanner}>
            <Text style={{ fontSize: 18 }}>⏳</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.underReviewTitle}>Verification Under Review</Text>
              <Text style={s.underReviewSub}>Our team is reviewing your documents. Usually 2-3 days.</Text>
            </View>
          </View>
        )}

        {/* ── Stats ── */}
        <View style={s.statsRow}>
          {[
            { label: 'Listings',  value: String(loading ? '…' : activeCount), icon: '📋', color: '#72e85c' },
            { label: 'Views',     value: '284', icon: '👁️', color: '#72e85c' },
            { label: 'Unlocks',   value: '12',  icon: '🔓', color: '#c8a84a' },
            { label: 'Rating',    value: '4.9', icon: '⭐', color: '#c8a84a' },
          ].map((st, i) => (
            <View key={i} style={s.statCard}>
              <Text style={s.statIcon}>{st.icon}</Text>
              <Text style={[s.statVal, { color: st.color }]}>{st.value}</Text>
              <Text style={s.statLbl}>{st.label}</Text>
            </View>
          ))}
        </View>

        {/* ── Add Listing CTA ── */}
        <TouchableOpacity
          style={s.addListingBtn}
          onPress={() => navigate('addListing')}
          activeOpacity={0.85}
        >
          <View style={s.addListingLeft}>
            <Text style={s.addListingIcon}>➕</Text>
            <View>
              <Text style={s.addListingTitle}>Add New Listing</Text>
              <Text style={s.addListingSub}>Upload photos & details — it's free</Text>
            </View>
          </View>
          <Text style={s.addListingArrow}>→</Text>
        </TouchableOpacity>

        {/* ── This month ── */}
        <View style={s.earningsCard}>
          <View style={{ flex: 1 }}>
            <Text style={s.earningsLabel}>THIS MONTH</Text>
            <Text style={s.earningsVal}>12 unlocks</Text>
            <Text style={s.earningsSub}>Buyers unlocked your contact 12 times</Text>
          </View>
          <View style={s.earningsRight}>
            <Text style={s.earningsEmoji}>📈</Text>
            <Text style={s.earningsPct}>+33%</Text>
            <Text style={s.earningsPctLbl}>vs last month</Text>
          </View>
        </View>

        {/* ── My Listings ── */}
        <View style={s.section}>
          <View style={s.secHeader}>
            <Text style={s.secTitle}>My Listings</Text>
            <TouchableOpacity
              style={s.addNewBtn}
              onPress={() => navigate('addListing')}
            >
              <Text style={s.addNewTxt}>+ Add New</Text>
            </TouchableOpacity>
          </View>

          {/* Tabs */}
          <View style={s.tabRow}>
            {['active', 'sold', 'draft'].map(tab => (
              <TouchableOpacity
                key={tab}
                style={[s.tabBtn, activeTab === tab && s.tabBtnActive]}
                onPress={() => setActiveTab(tab)}
              >
                <Text style={[s.tabTxt, activeTab === tab && s.tabTxtActive]}>
                  {tab.charAt(0).toUpperCase() + tab.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Listing rows */}
          {loading && (
            <View style={s.emptyState}>
              <ActivityIndicator color="#72e85c" />
              <Text style={[s.emptyStateTxt, { marginTop: 10 }]}>Loading listings...</Text>
            </View>
          )}

          {!loading && activeTab === 'active' && listings.map(item => (
            <View key={item.id} style={s.listingRow}>
              <View style={s.listingImg}>
                {item.photos?.[0] ? (
                  <Image source={{ uri: item.photos[0] }} style={s.listingPhoto} resizeMode="cover" />
                ) : (
                  <Text style={{ fontSize: 26 }}>{item.type === 'cat' ? '🐈' : '🐕'}</Text>
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.listingName}>{item.name} · {item.breed}</Text>
                <Text style={s.listingPrice}>₹{(item.price || 0).toLocaleString()}</Text>
                <View style={s.listingMeta}>
                  <Text style={s.listingMetaTxt}>{item.is_new ? '✨ New' : '📋 Listed'}</Text>
                </View>
              </View>
              <View style={s.activeBadge}>
                <Text style={s.activeBadgeTxt}>Active</Text>
              </View>
            </View>
          ))}

          {!loading && activeTab === 'active' && listings.length === 0 && (
            <View style={s.emptyState}>
              <Text style={{ fontSize: 32, marginBottom: 8 }}>📋</Text>
              <Text style={s.emptyStateTxt}>No active listings yet</Text>
              <Text style={[s.emptyStateTxt, { marginTop: 6, fontSize: 12 }]}>Tap "Add New Listing" to publish your first pet</Text>
            </View>
          )}

          {!loading && activeTab !== 'active' && listings.map(item => (
            <View key={item.id} style={s.listingRow}>
              <View style={s.listingImg}>
                {item.photos?.[0] ? (
                  <Image source={{ uri: item.photos[0] }} style={s.listingPhoto} resizeMode="cover" />
                ) : (
                  <Text style={{ fontSize: 26 }}>{item.type === 'cat' ? '🐈' : '🐕'}</Text>
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.listingName}>{item.name} · {item.breed}</Text>
                <Text style={s.listingPrice}>₹{(item.price || 0).toLocaleString()}</Text>
              </View>
            </View>
          ))}

          {!loading && activeTab !== 'active' && listings.length === 0 && (
            <View style={s.emptyState}>
              <Text style={{ fontSize: 32, marginBottom: 8 }}>
                {activeTab === 'sold' ? '🏷️' : '📝'}
              </Text>
              <Text style={s.emptyStateTxt}>No {activeTab} listings yet</Text>
            </View>
          )}
        </View>

        {/* ── Recent Activity ── */}
        <View style={s.section}>
          <Text style={s.secTitle}>Recent Activity</Text>
          <View style={s.activityCard}>
            {RECENT_ACTIVITY.map((a, i) => (
              <View key={a.id} style={[s.activityRow, i < RECENT_ACTIVITY.length - 1 && s.activityBorder]}>
                <View style={s.activityIconBox}>
                  <Text style={{ fontSize: 15 }}>{a.icon}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.activityAction}>
                    {a.action}{a.pet ? ` · ${a.pet}` : ''}
                  </Text>
                  {a.buyer ? <Text style={s.activityBuyer}>{a.buyer}</Text> : null}
                </View>
                <Text style={s.activityTime}>{a.time}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* ── Tips ── */}
        <View style={s.tipsCard}>
          <Text style={s.tipsTitle}>💡 Get more unlocks</Text>
          {[
            'Add at least 5 clear photos per listing',
            'Upload a short video of the puppy',
            'Mention KCI / TICA registration',
            'Add vaccination records to profile',
          ].map((tip, i) => (
            <Text key={i} style={s.tipItem}>· {tip}</Text>
          ))}
        </View>

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:           { flex: 1, backgroundColor: '#080a09' },

  // Header
  header:         { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12 },
  greet:          { fontSize: 12, color: '#7a8a7a', marginBottom: 3 },
  title:          { fontSize: 24, fontWeight: '700', color: '#eef2ee', letterSpacing: -0.5 },
  titleGold:      { color: '#c8a84a' },
  avatar:         { width: 42, height: 42, borderRadius: 21, backgroundColor: '#c8a84a', alignItems: 'center', justifyContent: 'center' },
  avatarTxt:      { fontSize: 16, fontWeight: '700', color: '#080a09' },

  // Verified
  verifiedStrip:  { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 20, marginBottom: 16, backgroundColor: 'rgba(114,232,92,0.08)', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9, borderWidth: 1, borderColor: 'rgba(114,232,92,0.2)' },
  verifiedIcon:   { color: '#72e85c', fontSize: 13, fontWeight: '700' },
  verifiedTxt:    { color: '#72e85c', fontSize: 12, fontWeight: '500' },

  // Get Verified banner
  getVerifiedBanner:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 20, marginBottom: 14, backgroundColor: 'rgba(24,119,242,0.08)', borderRadius: 16, padding: 16, borderWidth: 1.5, borderColor: 'rgba(24,119,242,0.35)' },
  getVerifiedLeft:    { flexDirection: 'row', alignItems: 'center', gap: 12 },
  blueTickSm:         { width: 32, height: 32, borderRadius: 16, backgroundColor: '#1877f2', alignItems: 'center', justifyContent: 'center' },
  blueTickSmTxt:      { color: '#fff', fontSize: 15, fontWeight: '800' },
  getVerifiedTitle:   { color: '#eef2ee', fontSize: 15, fontWeight: '700', marginBottom: 2 },
  getVerifiedSub:     { color: '#7a8a7a', fontSize: 12 },
  getVerifiedArrow:   { color: '#1877f2', fontSize: 20, fontWeight: '700' },
  underReviewBanner:  { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 20, marginBottom: 14, backgroundColor: 'rgba(200,168,74,0.08)', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(200,168,74,0.3)' },
  underReviewTitle:   { color: '#c8a84a', fontSize: 14, fontWeight: '700', marginBottom: 2 },
  underReviewSub:     { color: '#7a8a7a', fontSize: 12 },

  // Stats
  statsRow:       { flexDirection: 'row', marginHorizontal: 20, marginBottom: 14, gap: 10 },
  statCard:       { flex: 1, backgroundColor: '#0f1210', borderRadius: 16, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', gap: 3 },
  statIcon:       { fontSize: 16, marginBottom: 2 },
  statVal:        { fontSize: 18, fontWeight: '700' },
  statLbl:        { fontSize: 10, color: '#7a8a7a' },

  // Add listing CTA
  addListingBtn:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 20, marginBottom: 14, backgroundColor: 'rgba(114,232,92,0.08)', borderRadius: 16, padding: 16, borderWidth: 1.5, borderColor: 'rgba(114,232,92,0.3)' },
  addListingLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  addListingIcon: { fontSize: 22 },
  addListingTitle:{ color: '#eef2ee', fontSize: 15, fontWeight: '700', marginBottom: 2 },
  addListingSub:  { color: '#7a8a7a', fontSize: 12 },
  addListingArrow:{ color: '#72e85c', fontSize: 20, fontWeight: '700' },

  // Earnings
  earningsCard:   { flexDirection: 'row', alignItems: 'center', marginHorizontal: 20, marginBottom: 6, backgroundColor: 'rgba(200,168,74,0.08)', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(200,168,74,0.2)' },
  earningsLabel:  { color: '#c8a84a', fontSize: 10, fontWeight: '700', letterSpacing: 1.5, marginBottom: 4 },
  earningsVal:    { color: '#eef2ee', fontSize: 20, fontWeight: '700', marginBottom: 3 },
  earningsSub:    { color: '#7a8a7a', fontSize: 11, lineHeight: 16 },
  earningsRight:  { alignItems: 'center', gap: 2, marginLeft: 12 },
  earningsEmoji:  { fontSize: 26 },
  earningsPct:    { color: '#72e85c', fontSize: 18, fontWeight: '700' },
  earningsPctLbl: { color: '#7a8a7a', fontSize: 10 },

  // Section
  section:        { paddingHorizontal: 20, paddingTop: 16 },
  secHeader:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  secTitle:       { color: '#eef2ee', fontSize: 16, fontWeight: '700' },
  addNewBtn:      { backgroundColor: '#72e85c', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  addNewTxt:      { color: '#080a09', fontSize: 12, fontWeight: '700' },

  // Tabs
  tabRow:         { flexDirection: 'row', gap: 8, marginBottom: 12 },
  tabBtn:         { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 100, backgroundColor: '#0f1210', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  tabBtnActive:   { backgroundColor: 'rgba(114,232,92,0.10)', borderColor: 'rgba(114,232,92,0.3)' },
  tabTxt:         { color: '#7a8a7a', fontSize: 13 },
  tabTxtActive:   { color: '#72e85c', fontWeight: '600' },

  // Listing row
  listingRow:     { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#0f1210', borderRadius: 14, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  listingImg:     { width: 58, height: 58, borderRadius: 12, backgroundColor: '#1d221d', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  listingPhoto:   { width: 58, height: 58 },
  listingName:    { color: '#eef2ee', fontSize: 13, fontWeight: '600', marginBottom: 3 },
  listingPrice:   { color: '#72e85c', fontSize: 13, fontWeight: '600', marginBottom: 4 },
  listingMeta:    { flexDirection: 'row', gap: 10 },
  listingMetaTxt: { color: '#7a8a7a', fontSize: 11 },
  activeBadge:    { backgroundColor: 'rgba(114,232,92,0.10)', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: 'rgba(114,232,92,0.25)' },
  activeBadgeTxt: { color: '#72e85c', fontSize: 11, fontWeight: '600' },

  // Empty
  emptyState:     { alignItems: 'center', paddingVertical: 28 },
  emptyStateTxt:  { color: '#7a8a7a', fontSize: 14 },

  // Activity
  activityCard:   { backgroundColor: '#0f1210', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', overflow: 'hidden', marginBottom: 4 },
  activityRow:    { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  activityBorder: { borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  activityIconBox:{ width: 34, height: 34, borderRadius: 10, backgroundColor: '#1d221d', alignItems: 'center', justifyContent: 'center' },
  activityAction: { color: '#eef2ee', fontSize: 12, fontWeight: '500', marginBottom: 2 },
  activityBuyer:  { color: '#7a8a7a', fontSize: 11 },
  activityTime:   { color: '#7a8a7a', fontSize: 11 },

  // Tips
  tipsCard:       { marginHorizontal: 20, marginTop: 16, backgroundColor: 'rgba(114,232,92,0.05)', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: 'rgba(114,232,92,0.12)', gap: 6 },
  tipsTitle:      { color: '#eef2ee', fontSize: 13, fontWeight: '600', marginBottom: 4 },
  tipItem:        { color: '#7a8a7a', fontSize: 12, lineHeight: 18 },
});