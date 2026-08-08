import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, SafeAreaView, StatusBar, Image,
  RefreshControl, ActivityIndicator, Alert,
} from 'react-native';
import { supabase } from '../lib/supabase';

function relativeTime(iso) {
  if (!iso) return '';
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1)   return 'Just now';
  if (mins < 60)  return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)   return `${hrs} hour${hrs > 1 ? 's' : ''} ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7)   return `${days} day${days > 1 ? 's' : ''} ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export default function BreederHomeScreen({ navigate, user }) {
  const [activeTab,    setActiveTab]    = useState('active');
  const [allListings,  setAllListings]  = useState([]);
  const [breeder,      setBreeder]      = useState(null);
  const [dash,         setDash]         = useState(null);
  const [loading,      setLoading]      = useState(true);
  const [refreshing,   setRefreshing]   = useState(false);
  const [verifyStatus, setVerifyStatus] = useState(null); // null | 'pending' | 'approved'

  const avatarLetter = user?.name?.[0]?.toUpperCase() || 'B';

  const fetchMyListings = useCallback(async () => {
    try {
      const { data: breederData, error: breederErr } = await supabase
        .from('breeders')
        .select('id, name, verified, city, member_since')
        .eq('user_id', user?.id)
        .maybeSingle();

      // A breeder with no listings yet has no breeders row — that's fine.
      if (breederErr) throw breederErr;
      setBreeder(breederData);

      if (!breederData) {
        setAllListings([]);
        setDash(null);
        setVerifyStatus(null);
        return;
      }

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
        .select('id, name, breed, type, gender, dob, description, price, photos, video_url, health_cert_url, status, is_new, created_at')
        .eq('breeder_id', breederData.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setAllListings(data || []);

      const { data: dashData } = await supabase.rpc('get_breeder_dashboard');
      setDash(dashData || null);
    } catch {
      setAllListings([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id]);

  useEffect(() => {
    setLoading(true);
    fetchMyListings();
  }, [fetchMyListings]);

  const onRefresh = () => { setRefreshing(true); fetchMyListings(); };

  // ── Listing management ──
  const changeStatus = async (listing, status) => {
    setAllListings(prev => prev.map(l => (l.id === listing.id ? { ...l, status } : l)));
    const { error } = await supabase.from('listings').update({ status }).eq('id', listing.id);
    if (error) { Alert.alert('Could not update', error.message); fetchMyListings(); }
  };

  const confirmDelete = (listing) => {
    Alert.alert(
      `Delete ${listing.name}?`,
      'This permanently removes the listing. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete', style: 'destructive',
          onPress: async () => {
            setAllListings(prev => prev.filter(l => l.id !== listing.id));
            const { error } = await supabase.from('listings').delete().eq('id', listing.id);
            if (error) { Alert.alert('Could not delete', error.message); fetchMyListings(); }
          },
        },
      ],
    );
  };

  const listingActions = (listing) => {
    const opts = [{ text: 'Edit Listing', onPress: () => navigate('addListing', { listing }) }];
    if (listing.status === 'available') {
      opts.push({ text: 'Mark as Sold', onPress: () => changeStatus(listing, 'sold') });
      opts.push({ text: 'Move to Draft', onPress: () => changeStatus(listing, 'draft') });
    } else {
      opts.push({ text: 'Mark as Available', onPress: () => changeStatus(listing, 'available') });
    }
    opts.push({ text: 'Delete Listing', style: 'destructive', onPress: () => confirmDelete(listing) });
    opts.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert(listing.name, 'Manage this listing', opts);
  };

  const statusFilter = activeTab === 'active' ? 'available'
    : activeTab === 'sold' ? 'sold' : 'draft';
  const listings    = allListings.filter(l => l.status === statusFilter);
  const activeCount = allListings.filter(l => l.status === 'available').length;
  const recent      = dash?.recent || [];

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
            { label: 'Listings', value: loading ? '…' : String(activeCount), icon: '📋', color: '#72e85c' },
            { label: 'Views',    value: loading ? '…' : String(dash?.views ?? 0), icon: '👁️', color: '#72e85c' },
            { label: 'Unlocks',  value: loading ? '…' : String(dash?.unlocks_total ?? 0), icon: '🔓', color: '#c8a84a' },
            { label: 'Rating',   value: dash?.avg_rating ? String(dash.avg_rating) : '—', icon: '⭐', color: '#c8a84a' },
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
            <Text style={s.earningsVal}>{dash?.unlocks_month ?? 0} unlock{(dash?.unlocks_month ?? 0) === 1 ? '' : 's'}</Text>
            <Text style={s.earningsSub}>
              {(dash?.unlocks_month ?? 0) > 0
                ? `Buyers unlocked your contact ${dash.unlocks_month} time${dash.unlocks_month === 1 ? '' : 's'} this month`
                : 'No unlocks yet this month — add more photos to attract buyers'}
            </Text>
          </View>
          <View style={s.earningsRight}>
            <Text style={s.earningsEmoji}>📈</Text>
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

          {!loading && listings.map(item => (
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
                  <Text style={s.listingMetaTxt}>
                    {item.status === 'available' ? (item.is_new ? '✨ New' : '📋 Listed')
                      : item.status === 'sold' ? '🏷️ Sold' : '📝 Draft'}
                  </Text>
                </View>
              </View>
              <TouchableOpacity style={s.manageBtn} onPress={() => listingActions(item)}>
                <Text style={s.manageBtnTxt}>Manage</Text>
              </TouchableOpacity>
            </View>
          ))}

          {!loading && listings.length === 0 && (
            <View style={s.emptyState}>
              <Text style={{ fontSize: 32, marginBottom: 8 }}>
                {activeTab === 'active' ? '📋' : activeTab === 'sold' ? '🏷️' : '📝'}
              </Text>
              <Text style={s.emptyStateTxt}>No {activeTab} listings yet</Text>
              {activeTab === 'active' && (
                <Text style={[s.emptyStateTxt, { marginTop: 6, fontSize: 12 }]}>Tap "Add New Listing" to publish your first pet</Text>
              )}
            </View>
          )}
        </View>

        {/* ── Recent Activity ── */}
        <View style={s.section}>
          <Text style={s.secTitle}>Recent Activity</Text>
          <View style={s.activityCard}>
            {recent.length === 0 ? (
              <View style={s.activityRow}>
                <View style={s.activityIconBox}><Text style={{ fontSize: 15 }}>👋</Text></View>
                <View style={{ flex: 1 }}>
                  <Text style={s.activityAction}>No activity yet</Text>
                  <Text style={s.activityBuyer}>Unlocks and reviews will show up here</Text>
                </View>
              </View>
            ) : (
              recent.map((a, i) => (
                <View key={i} style={[s.activityRow, i < recent.length - 1 && s.activityBorder]}>
                  <View style={s.activityIconBox}>
                    <Text style={{ fontSize: 15 }}>🔓</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.activityAction}>
                      Contact unlocked{a.listing ? ` · ${a.listing}` : ''}
                    </Text>
                  </View>
                  <Text style={s.activityTime}>{relativeTime(a.at)}</Text>
                </View>
              ))
            )}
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
  manageBtn:      { backgroundColor: '#1d221d', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  manageBtnTxt:   { color: '#eef2ee', fontSize: 12, fontWeight: '600' },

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