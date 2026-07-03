import React from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, SafeAreaView, StatusBar, Alert, Linking, Share,
} from 'react-native';

const MOCK_USER = {
  name:          'Rahul M.',
  email:         'rahul@example.com',
  phone:         '+91 98765 43210',
  plan:          'Standard',
  planPrice:     499,
  contactsUsed:  3,
  contactsTotal: 8,
  renewDate:     '7 Jul 2026',
  joinDate:      'Jan 2026',
};

const HISTORY = [
  { id: '1', petName: 'Max',   breed: 'Golden Retriever', breeder: 'Rajesh Kumar', date: '2 days ago',  emoji: '🐕' },
  { id: '2', petName: 'Rocky', breed: 'Labrador',         breeder: 'Rajesh Kumar', date: '5 days ago',  emoji: '🐕' },
  { id: '3', petName: 'Luna',  breed: 'Maine Coon',       breeder: 'Priya Shah',   date: '2 weeks ago', emoji: '🐈' },
];

const TERMS_TEXT =
  'GetPet connects pet buyers with verified breeders. We do not handle any pet transactions directly.\n\n' +
  '• Listings are published by independent breeders.\n' +
  '• Subscription fees are for contact unlocks only.\n' +
  '• Always verify health records before any transaction.\n' +
  '• GetPet is not responsible for disputes between buyers and breeders.\n\n' +
  'By using GetPet you agree to these terms.';

export default function ProfileScreen({ navigate, role, onLogout }) {
  const u           = MOCK_USER;
  const isBuyer     = role !== 'breeder';
  const contactsPct = (u.contactsUsed / u.contactsTotal) * 100;

  const handleReferFriend = () => {
    Share.share({
      message:
        `Hey! I'm using GetPet to find verified pets near me. Download it and use my referral code GETPET-${u.phone.slice(-4)} to get 1 free contact unlock! 🐾`,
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

  const handleTerms = () => {
    Alert.alert('Terms of Service', TERMS_TEXT, [{ text: 'Got it' }]);
  };

  // Settings rows for both roles
  const SETTINGS = [
    { icon: '⭐', label: 'Rate GetPet',    sub: 'Leave a review on the store', onPress: handleRateApp     },
    { icon: '🎁', label: 'Refer a Friend', sub: 'Share & get 1 free contact',  onPress: handleReferFriend },
    { icon: '❓', label: 'Help & Support', sub: 'Chat with our AI assistant',   onPress: handleHelpSupport },
    { icon: '📄', label: 'Terms of Service',sub: 'Legal info',                  onPress: handleTerms       },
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

      <ScrollView showsVerticalScrollIndicator={false}>

        {/* ── User card ── */}
        <View style={s.userCard}>
          <View style={[s.avatar, !isBuyer && s.avatarBreeder]}>
            <Text style={s.avatarTxt}>{u.name[0]}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.userName}>{u.name}</Text>
            <Text style={s.userEmail}>{u.email}</Text>
            <Text style={s.userPhone}>{u.phone}</Text>
          </View>
          <View style={s.memberBadge}>
            <Text style={s.memberTxt}>Since {u.joinDate}</Text>
          </View>
        </View>

        {/* ── Subscription card (buyers only) ── */}
        {isBuyer && (
          <View style={s.subCard}>
            <View style={s.subTop}>
              <View>
                <Text style={s.subPlan}>{u.plan} Plan</Text>
                <Text style={s.subPrice}>₹{u.planPrice}/month</Text>
              </View>
              <TouchableOpacity style={s.upgradeBtn} onPress={() => navigate('subscription', {})}>
                <Text style={s.upgradeTxt}>Upgrade</Text>
              </TouchableOpacity>
            </View>
            <View style={s.contactsRow}>
              <Text style={s.contactsLbl}>Contacts used</Text>
              <Text style={s.contactsNum}>{u.contactsUsed} / {u.contactsTotal}</Text>
            </View>
            <View style={s.barTrack}>
              <View style={[s.barFill, { width: `${contactsPct}%` }]} />
            </View>
            <Text style={s.renewTxt}>Renews {u.renewDate} · Unused contacts reset</Text>
          </View>
        )}

        {/* ── Breeder info card (breeders only) ── */}
        {!isBuyer && (
          <View style={s.breederCard}>
            <View style={s.breederCardRow}>
              <Text style={s.breederCardIcon}>✓</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.breederCardTitle}>Verified Breeder</Text>
                <Text style={s.breederCardSub}>Your listings are visible to all buyers</Text>
              </View>
            </View>
          </View>
        )}

        {/* ── Unlocked contacts history (buyers only) ── */}
        {isBuyer && (
          <View style={s.section}>
            <Text style={s.secLabel}>UNLOCKED CONTACTS ({HISTORY.length})</Text>
            {HISTORY.map(h => (
              <View key={h.id} style={s.historyRow}>
                <View style={s.historyIcon}>
                  <Text style={{ fontSize: 20 }}>{h.emoji}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.historyPet}>{h.petName} · {h.breed}</Text>
                  <Text style={s.historyBreeder}>{h.breeder}</Text>
                </View>
                <Text style={s.historyDate}>{h.date}</Text>
              </View>
            ))}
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
        <TouchableOpacity style={s.logoutBtn} onPress={onLogout}>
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
