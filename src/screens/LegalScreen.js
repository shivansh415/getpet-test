import React from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, SafeAreaView, StatusBar,
} from 'react-native';

const TERMS = [
  ['What GetPet is', 'GetPet connects pet buyers with independent breeders. We are a discovery and introduction platform — we do not sell pets, take part in any transaction, or guarantee any listing, breeder or animal.'],
  ['Subscriptions & contacts', 'Paid plans unlock breeder contact details (phone, WhatsApp and exact location). A plan lasts 30 days from purchase. Unused contacts do not carry over. A contact you have already unlocked stays available to you.'],
  ['Refunds', 'Because a subscription grants immediate access to contact information, fees are generally non-refundable once a contact has been unlocked. Contact support for billing issues.'],
  ['Breeder responsibilities', 'Breeders are solely responsible for the accuracy of their listings, the health and legality of their animals, and compliance with local law. Fake documents or stolen photos result in removal and a permanent ban.'],
  ['Buyer safety', 'Always meet in a public place first, verify health and registration papers, and never transfer money before meeting in person. GetPet is not responsible for disputes, losses or harm arising between buyers and breeders.'],
  ['Acceptable use', 'No illegal sales, no misrepresentation, no harassment, no scraping. We may remove content and suspend accounts that violate these terms.'],
  ['Changes', 'We may update these terms; continued use means you accept the current version.'],
];

const PRIVACY = [
  ['What we collect', 'Your email and password (for login), and the profile details you add (name, phone, city, and — for breeders — your exact location). We record in-app activity (screens viewed, searches, unlocks) to run and improve the service.'],
  ['How contact details are shared', 'A breeder\'s phone and exact location are shown only to buyers who have paid to unlock that breeder. They are never public.'],
  ['Payments', 'Payments are processed by Razorpay. We store a record of the plan and amount, not your card details.'],
  ['Storage & security', 'Data is stored with Supabase. Access is restricted by row-level security so users can only read their own private data. Verification documents are kept in private storage.'],
  ['Your rights', 'You can edit your profile at any time, and you can permanently delete your account and all associated data from Edit Profile → Delete Account.'],
  ['Contact', 'For any privacy request, contact GetPet support from the Help & Support option in your profile.'],
];

export default function LegalScreen({ navigate, doc = 'terms' }) {
  const isTerms = doc !== 'privacy';
  const sections = isTerms ? TERMS : PRIVACY;

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#080a09" />
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigate('profile')}>
          <Text style={s.backTxt}>←</Text>
        </TouchableOpacity>
        <Text style={s.headerTitle}>{isTerms ? 'Terms of Service' : 'Privacy Policy'}</Text>
        <View style={{ width: 38 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 20 }} showsVerticalScrollIndicator={false}>
        <Text style={s.updated}>Last updated: July 2026</Text>
        {sections.map(([title, body], i) => (
          <View key={i} style={s.block}>
            <Text style={s.blockTitle}>{title}</Text>
            <Text style={s.blockBody}>{body}</Text>
          </View>
        ))}
        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:        { flex: 1, backgroundColor: '#080a09' },
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)' },
  backBtn:     { width: 38, height: 38, borderRadius: 19, backgroundColor: '#1d221d', alignItems: 'center', justifyContent: 'center' },
  backTxt:     { color: '#eef2ee', fontSize: 18 },
  headerTitle: { color: '#eef2ee', fontSize: 17, fontWeight: '600' },
  updated:     { color: '#7a8a7a', fontSize: 12, marginBottom: 18 },
  block:       { marginBottom: 20 },
  blockTitle:  { color: '#eef2ee', fontSize: 15, fontWeight: '700', marginBottom: 6 },
  blockBody:   { color: '#7a8a7a', fontSize: 14, lineHeight: 21 },
});
