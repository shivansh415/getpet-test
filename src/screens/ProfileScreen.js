import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, SafeAreaView, StatusBar, Alert, Linking, Share,
  RefreshControl,
} from 'react-native';
import { supabase } from '../lib/supabase';

const PLAN_META = {
  starter:   { label: 'Starter',   price: 199,  total: 3 },
  standard:  { label: 'Standard',  price: 499,  total: 8 },
  premium:   { label: 'Premium',   price: 999,  total: 15 },
  unlimited: { label: 'Unlimited', price: 1999, total: null }, // null = unlimited
};

function relativeDate(iso) {
  if (!iso) return '';
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days <= 0)  return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7)   return `${days} days ago`;
  if (days < 30)  return `${Math.floor(days / 7)} week${days >= 14 ? 's' : ''} ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export default function ProfileScreen({ navigate, user, role, onLogout, onSwitchRole }) {
  const isBuyer = role !== 'breeder';

  const [subscription, setSubscription] = useState(null);
  const [history,      setHistory]      = useState([]);
  const [breederRow,   setBreederRow]   = useState(null);
  const [refreshing,   setRefreshing]   = useState(false);

  const loadData = useCallback(async () => {
    if (!user?.id) return;
    try {
      const [subRes, histRes, breederRes] = await Promise.all([
        supabase.from('subscriptions')
          .select('plan, contacts_remaining, reset_date, created_at')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(1).maybeSingle(),
        supabase.from('contacts_unlocked')
          .select('id, unlocked_at, listings ( name, breed, type ), breeders ( name )')
          .eq('buyer_id', user.id)
          .order('unlocked_at', { ascending: false }),
        supabase.from('breeders')
          .select('id, verified')
          .eq('user_id', user.id)
          .maybeSingle(),
      ]);
      setSubscription(subRes.data || null);
      setHistory(histRes.data || []);
      setBreederRow(breederRes.data || null);
    } catch (e) {
      console.warn('Profile data load failed:', e.message);
    } finally {
      setRefreshing(false);
    }
  }, [user?.id]);

  useEffect(() => { loadData(); }, [loadData]);

  const onRefresh = () => { setRefreshing(true); loadData(); };

  const planMeta   = subscription ? PLAN_META[subscription.plan] : null;
  const planActive = subscription && (!subscription.reset_date || new Date(subscription.reset_date) >= new Date());
  const totalContacts = planMeta?.total;
  const remaining     = subscription?.contacts_remaining ?? 0;
  const usedPct       = totalContacts
    ? Math.min(100, Math.max(0, ((totalContacts - remaining) / totalContacts) * 100))
    : 0;
  const daysLeft      = subscription?.reset_date
    ? Math.ceil((new Date(subscription.reset_date) - new Date()) / 86400000)
    : null;
  const expiringSoon  = planActive && daysLeft != null && daysLeft <= 5;
  const outOfContacts = planActive && totalContacts && remaining <= 0;

  const displayName = user?.name  || 'Pet Lover';
  const joinDate    = user?.created_at
    ? new Date(user.created_at).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
    : '';

  const handleReferFriend = () => {
    const code = (user?.phone?.slice(-4)) || (user?.email?.slice(0, 4).toUpperCase()) || 'PAWS';
    Share.share({
      message:
        `Hey! I'm using GetPet to find verified pets near me. Download it and use my referral code GETPET-${code} to get 1 free contact unlock! 🐾`,
    });
  };

  const handleHelpSupport = () => {
    navigate('chat');
  };

  const handleRateApp = () => {
    // Replace these URLs with your real Play Store / App Store links once published
    const url = 'https://play.google.com/store/apps';
    Linking.canOpenURL(url).then(supported => {
      if (supported) Linking.openURL(url);
      else Alert.alert('Rate GetPet', 'Search for "GetPet" on the Play Store or App Store to leave a review! 🐾');
    });
  };

  const handleTerms   = () => navigate('legal', { doc: 'terms' });
  const handlePrivacy = () => navigate('legal', { doc: 'privacy' });

  const handleSwitchRole = () => {
    const newRole = isBuyer ? 'breeder' : 'buyer';
    Alert.alert(
      `Switch to ${isBuyer ? 'Breeder' : 'Buyer'} mode?`,
      isBuyer
        ? 'You\'ll get the breeder dashboard to list and manage your pets.'
        : 'You\'ll switch back to browsing pets as a buyer.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Switch', onPress: () => onSwitchRole?.(newRole) },
      ],
    );
  };

  const handleLogout = () => {
    Alert.alert('Log out?', 'You can sign back in anytime.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log Out', style: 'destructive', onPress: onLogout },
    ]);
  };

  const SETTINGS = [
    {
      icon: '✏️',
      label: 'Edit Profile',
      sub: 'Name, phone, city & password',
      onPress: () => navigate('editProfile'),
    },
    {
      icon: '💬',
      label: 'Messages',
      sub: 'Your in-app conversations',
      onPress: () => navigate('messages'),
    },
    {
      icon: isBuyer ? '🏠' : '🐾',
      label: `Switch to ${isBuyer ? 'Breeder' : 'Buyer'} Mode`,
      sub: isBuyer ? 'List and manage your pets' : 'Browse pets as a buyer',
      onPress: handleSwitchRole,
    },
    { icon: '⭐', label: 'Rate GetPet',    sub: 'Leave a review on the store', onPress: handleRateApp     },
    { icon: '🎁', label: 'Refer a Friend', sub: 'Share & get 1 free contact',  onPress: handleReferFriend },
    { icon: '❓', label: 'Help & Support', sub: 'Chat with our AI assistant',   onPress: handleHelpSupport },
    { icon: '📄', label: 'Terms of Service',sub: 'How GetPet works',            onPress: handleTerms       },
    { icon: '🔒', label: 'Privacy Policy',  sub: 'How we handle your data',      onPress: handlePrivacy     },
  ];

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#080a09" />

      <View style={s.header}>
        <Text style={s.title}>Profile</Text>
        <View style={s.roleBadge}>
          <Text style={[s.roleBadgeTxt, !isBuyer && s.roleBadgeTxtBreeder]}>
            {isBuyer ? '🐾 Buyer' : '🏠 Breeder'}
          </Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#72e85c" colors={['#72e85c']} />
        }
      >

        {/* ── User card ── */}
        <View style={s.userCard}>
          <View style={[s.avatar, !isBuyer && s.avatarBreeder]}>
            <Text style={s.avatarTxt}>{displayName[0]?.toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.userName}>{displayName}</Text>
            <Text style={s.userEmail}>{user?.email}</Text>
            {user?.phone ? <Text style={s.userPhone}>{user.phone}</Text> : null}
          </View>
          {joinDate ? (
            <View style={s.memberBadge}>
              <Text style={s.memberTxt}>Since {joinDate}</Text>
            </View>
          ) : null}
        </View>

        {/* ── Subscription card (buyers only) ── */}
        {isBuyer && (
          <View style={s.subCard}>
            {planActive && planMeta ? (
              <>
                <View style={s.subTop}>
                  <View>
                    <Text style={s.subPlan}>{planMeta.label} Plan</Text>
                    <Text style={s.subPrice}>₹{planMeta.price}/month</Text>
                  </View>
                  <TouchableOpacity style={s.upgradeBtn} onPress={() => navigate('subscription', {})}>
                    <Text style={s.upgradeTxt}>Upgrade</Text>
                  </TouchableOpacity>
                </View>
                <View style={s.contactsRow}>
                  <Text style={s.contactsLbl}>Contacts left</Text>
                  <Text style={s.contactsNum}>
                    {totalContacts ? `${remaining} / ${totalContacts}` : 'Unlimited ∞'}
                  </Text>
                </View>
                {totalContacts ? (
                  <View style={s.barTrack}>
                    <View style={[s.barFill, { width: `${100 - usedPct}%` }]} />
                  </View>
                ) : null}
                {subscription.reset_date ? (
                  <Text style={s.renewTxt}>
                    Expires {new Date(subscription.reset_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </Text>
                ) : null}
                {(expiringSoon || outOfContacts) && (
                  <TouchableOpacity style={s.renewNudge} onPress={() => navigate('subscription', {})} activeOpacity={0.85}>
                    <Text style={s.renewNudgeTxt}>
                      {outOfContacts
                        ? '⚠️ You\'re out of contacts — tap to top up'
                        : `⏳ Plan expires in ${daysLeft} day${daysLeft === 1 ? '' : 's'} — tap to renew`}
                    </Text>
                  </TouchableOpacity>
                )}
              </>
            ) : (
              <>
                <View style={s.subTop}>
                  <View>
                    <Text style={s.subPlan}>No active plan</Text>
                    <Text style={s.renewTxt}>Subscribe to unlock breeder contacts</Text>
                  </View>
                  <TouchableOpacity style={s.upgradeBtn} onPress={() => navigate('subscription', {})}>
                    <Text style={s.upgradeTxt}>View Plans</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        )}

        {/* ── Breeder info card (breeders only) ── */}
        {!isBuyer && (
          breederRow?.verified ? (
            <View style={s.breederCard}>
              <View style={s.breederCardRow}>
                <Text style={s.breederCardIcon}>✓</Text>
                <View style={{ flex: 1 }}>
                  <Text style={s.breederCardTitle}>Verified Breeder</Text>
                  <Text style={s.breederCardSub}>Your listings are visible to all buyers</Text>
                </View>
              </View>
            </View>
          ) : (
            <TouchableOpacity style={s.breederCard} onPress={() => navigate('getVerified')} activeOpacity={0.8}>
              <View style={s.breederCardRow}>
                <Text style={s.breederCardIcon}>🛡️</Text>
                <View style={{ flex: 1 }}>
                  <Text style={s.breederCardTitle}>Not verified yet</Text>
                  <Text style={s.breederCardSub}>Get the ✓ badge — buyers trust verified breeders</Text>
                </View>
                <Text style={{ color: '#c8a84a', fontSize: 16 }}>›</Text>
              </View>
            </TouchableOpacity>
          )
        )}

        {/* ── Unlocked contacts history (buyers only) ── */}
        {isBuyer && (
          <View style={s.section}>
            <Text style={s.secLabel}>UNLOCKED CONTACTS ({history.length})</Text>
            {history.length === 0 ? (
              <Text style={s.emptyHistory}>
                No contacts unlocked yet. Find a pet you love and unlock the breeder's contact!
              </Text>
            ) : (
              history.map(h => (
                <View key={h.id} style={s.historyRow}>
                  <View style={s.historyIcon}>
                    <Text style={{ fontSize: 20 }}>{h.listings?.type === 'cat' ? '🐈' : '🐕'}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.historyPet}>
                      {h.listings ? `${h.listings.name} · ${h.listings.breed}` : 'Listing removed'}
                    </Text>
                    <Text style={s.historyBreeder}>{h.breeders?.name || 'Breeder'}</Text>
                  </View>
                  <Text style={s.historyDate}>{relativeDate(h.unlocked_at)}</Text>
                </View>
              ))
            )}
          </View>
        )}

        <View style={s.divider} />

        {/* ── Settings ── */}
        <View style={s.section}>
          <Text style={s.secLabel}>SETTINGS</Text>
          {SETTINGS.map((st, i) => (
            <TouchableOpacity
              key={i}
              style={s.settingRow}
              onPress={st.onPress}
              activeOpacity={0.7}
            >
              <Text style={{ fontSize: 18, width: 28 }}>{st.icon}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.settingLabel}>{st.label}</Text>
                <Text style={s.settingSub}>{st.sub}</Text>
              </View>
              <Text style={{ color: '#7a8a7a', fontSize: 16 }}>›</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* ── Logout ── */}
        <TouchableOpacity style={s.logoutBtn} onPress={handleLogout}>
          <Text style={s.logoutTxt}>Log Out</Text>
        </TouchableOpacity>

        <Text style={s.version}>GetPet v1.0.0 · Made with 🐾 in India</Text>

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:               { flex: 1, backgroundColor: '#080a09' },
  header:             { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)' },
  title:              { color: '#eef2ee', fontSize: 22, fontWeight: '700' },
  roleBadge:          { backgroundColor: '#1d221d', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  roleBadgeTxt:       { color: '#72e85c', fontSize: 12, fontWeight: '600' },
  roleBadgeTxtBreeder:{ color: '#c8a84a' },

  // User card
  userCard:      { flexDirection: 'row', alignItems: 'center', gap: 14, margin: 16, backgroundColor: '#0f1210', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  avatar:        { width: 56, height: 56, borderRadius: 28, backgroundColor: '#72e85c', alignItems: 'center', justifyContent: 'center' },
  avatarBreeder: { backgroundColor: '#c8a84a' },
  avatarTxt:     { fontSize: 22, fontWeight: '700', color: '#080a09' },
  userName:      { color: '#eef2ee', fontSize: 16, fontWeight: '600', marginBottom: 2 },
  userEmail:     { color: '#7a8a7a', fontSize: 12, marginBottom: 1 },
  userPhone:     { color: '#7a8a7a', fontSize: 12 },
  memberBadge:   { backgroundColor: '#1d221d', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  memberTxt:     { color: '#7a8a7a', fontSize: 10 },

  // Subscription card
  subCard:       { marginHorizontal: 16, marginBottom: 6, backgroundColor: '#0f1210', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  subTop:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  subPlan:       { color: '#eef2ee', fontSize: 16, fontWeight: '700', marginBottom: 3 },
  subPrice:      { color: '#72e85c', fontSize: 14, fontWeight: '600' },
  upgradeBtn:    { backgroundColor: '#72e85c', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 7 },
  upgradeTxt:    { color: '#080a09', fontSize: 13, fontWeight: '700' },
  contactsRow:   { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  contactsLbl:   { color: '#7a8a7a', fontSize: 12 },
  contactsNum:   { color: '#eef2ee', fontSize: 12, fontWeight: '600' },
  barTrack:      { height: 5, backgroundColor: '#2e382e', borderRadius: 3, overflow: 'hidden', marginBottom: 8 },
  barFill:       { height: '100%', backgroundColor: '#72e85c', borderRadius: 3 },
  renewTxt:      { color: '#7a8a7a', fontSize: 11 },
  renewNudge:    { marginTop: 10, backgroundColor: 'rgba(200,168,74,0.10)', borderRadius: 10, paddingVertical: 9, paddingHorizontal: 12, borderWidth: 1, borderColor: 'rgba(200,168,74,0.3)' },
  renewNudgeTxt: { color: '#c8a84a', fontSize: 12, fontWeight: '600', textAlign: 'center' },

  // Breeder info card
  breederCard:      { marginHorizontal: 16, marginBottom: 6, backgroundColor: 'rgba(200,168,74,0.07)', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: 'rgba(200,168,74,0.25)' },
  breederCardRow:   { flexDirection: 'row', alignItems: 'center', gap: 12 },
  breederCardIcon:  { fontSize: 20, color: '#72e85c', fontWeight: '700' },
  breederCardTitle: { color: '#eef2ee', fontSize: 15, fontWeight: '600', marginBottom: 2 },
  breederCardSub:   { color: '#7a8a7a', fontSize: 12 },

  // Section / history
  section:        { paddingHorizontal: 16, paddingVertical: 14 },
  secLabel:       { color: '#7a8a7a', fontSize: 10, fontWeight: '700', letterSpacing: 1.5, marginBottom: 12 },
  divider:        { height: 1, backgroundColor: 'rgba(255,255,255,0.07)', marginHorizontal: 16 },
  emptyHistory:   { color: '#7a8a7a', fontSize: 13, lineHeight: 19 },
  historyRow:     { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  historyIcon:    { width: 40, height: 40, borderRadius: 12, backgroundColor: '#1d221d', alignItems: 'center', justifyContent: 'center' },
  historyPet:     { color: '#eef2ee', fontSize: 13, fontWeight: '600', marginBottom: 2 },
  historyBreeder: { color: '#7a8a7a', fontSize: 11 },
  historyDate:    { color: '#7a8a7a', fontSize: 11 },

  // Settings
  settingRow:    { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  settingLabel:  { color: '#eef2ee', fontSize: 14, marginBottom: 1 },
  settingSub:    { color: '#7a8a7a', fontSize: 11 },

  // Logout
  logoutBtn:     { alignSelf: 'center', marginTop: 8, paddingVertical: 12, paddingHorizontal: 32, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(226,75,75,0.3)', backgroundColor: 'rgba(226,75,75,0.06)' },
  logoutTxt:     { color: '#e24b4b', fontSize: 14, fontWeight: '600' },
  version:       { color: '#2e382e', fontSize: 11, textAlign: 'center', marginTop: 16 },
});
