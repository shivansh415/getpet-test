import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, SafeAreaView, StatusBar, Modal, ActivityIndicator, Alert,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { supabase } from '../lib/supabase';
import { track } from '../lib/analytics';

const PLANS = [
  { id: 'starter',   icon: '🌱', label: 'Starter',   contacts: '3 breeder contacts',       price: 199,  desc: 'Great for first-time buyers exploring options', gold: false },
  { id: 'standard',  icon: '⭐', label: 'Standard',  contacts: '8 breeder contacts',       price: 499,  desc: 'Perfect for buyers comparing multiple breeders', popular: true, gold: false },
  { id: 'premium',   icon: '💎', label: 'Premium',   contacts: '15 breeder contacts',      price: 999,  desc: 'For serious buyers who want the best choice', gold: false },
  { id: 'unlimited', icon: '👑', label: 'Unlimited', contacts: 'Unlimited contacts · 30 days', price: 1999, desc: 'For power users, rescues & large breeders', gold: true },
];

// ── Razorpay HTML page loaded inside WebView. Bound to a server-created order. ──
const getRazorpayHTML = (order, plan, user) => `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { background: #080a09; display: flex; align-items: center; justify-content: center; min-height: 100vh; font-family: sans-serif; }
    .loading { color: #72e85c; font-size: 16px; text-align: center; }
    .paw { font-size: 48px; display: block; margin-bottom: 16px; }
  </style>
</head>
<body>
  <div class="loading"><span class="paw">🐾</span>Opening payment...</div>
  <script>
    var options = {
      key:         '${order.key_id}',
      order_id:    '${order.order_id}',
      amount:      ${order.amount},
      currency:    'INR',
      name:        'GetPet',
      description: 'GetPet ${plan.label} Plan - ${plan.contacts}',
      prefill:     { email: '${user?.email || ''}', contact: '${user?.phone || ''}' },
      theme:       { color: '#72e85c' },
      modal:       { backdropclose: false, escape: false,
                     ondismiss: function() { window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'PAYMENT_DISMISSED' })); } },
      handler: function(response) {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type:       'PAYMENT_SUCCESS',
          paymentId:  response.razorpay_payment_id,
          orderId:    response.razorpay_order_id,
          signature:  response.razorpay_signature,
        }));
      }
    };
    var rzp = new Razorpay(options);
    rzp.on('payment.failed', function(response) {
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'PAYMENT_FAILED', error: response.error.description }));
    });
    setTimeout(function() { rzp.open(); }, 600);
  </script>
</body>
</html>
`;

export default function SubscriptionScreen({ listing, navigate, user }) {
  const [selected,      setSelected]      = useState('standard');
  const [showPayment,   setShowPayment]   = useState(false);
  const [webLoading,    setWebLoading]    = useState(true);
  const [busy,          setBusy]          = useState(false);
  const [busyLabel,     setBusyLabel]     = useState('');
  const [order,         setOrder]         = useState(null);
  const [existingSub,   setExistingSub]   = useState(null);

  const selectedPlan = PLANS.find(p => p.id === selected);

  const getBreederId = () =>
    listing?.breeders?.id || listing?.breeder_id || listing?.breederId;

  useEffect(() => {
    track('paywall_view', { listing_id: listing?.id, breeder_id: getBreederId() });
    // Does the user already have an active plan with contacts left?
    (async () => {
      if (!user?.id) return;
      const today = new Date().toISOString().split('T')[0];
      const { data } = await supabase
        .from('subscriptions')
        .select('plan, contacts_remaining, reset_date')
        .eq('user_id', user.id)
        .gt('contacts_remaining', 0)
        .gte('reset_date', today)
        .order('reset_date', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (data) setExistingSub(data);
    })();
  }, [user?.id]);

  // ── Unlock the current listing using an existing subscription (no payment) ──
  const unlockWithExistingPlan = async () => {
    if (!listing?.id || !getBreederId()) return;
    setBusy(true);
    setBusyLabel('Unlocking contact...');
    try {
      const { data, error } = await supabase.functions.invoke('unlock-contact', {
        body: { breeder_id: getBreederId(), listing_id: listing.id },
      });
      if (error || !data?.success) {
        throw new Error(data?.error || error?.message || 'Could not unlock contact');
      }
      track('contact_unlocked', { listing_id: listing.id, breeder_id: getBreederId(), via: 'existing_plan' });
      navigate('contactRevealed', { listing });
    } catch (err) {
      Alert.alert('Could not unlock', err.message || 'Please try again.');
    } finally {
      setBusy(false);
      setBusyLabel('');
    }
  };

  // ── Start a paid subscription: create a server order, then open checkout ──
  const startPayment = async () => {
    setBusy(true);
    setBusyLabel('Preparing secure payment...');
    try {
      track('payment_started', { plan: selectedPlan.id, price: selectedPlan.price });
      const { data, error } = await supabase.functions.invoke('create-order', {
        body: { plan: selectedPlan.id },
      });
      if (error || !data?.success) {
        throw new Error(data?.error || error?.message || 'Could not start payment');
      }
      setOrder(data);       // { order_id, amount, currency, key_id }
      setWebLoading(true);
      setShowPayment(true);
    } catch (err) {
      Alert.alert('Payment error', err.message || 'Please try again.');
    } finally {
      setBusy(false);
      setBusyLabel('');
    }
  };

  const handlePaymentSuccess = async (msg) => {
    setShowPayment(false);
    setBusy(true);
    setBusyLabel('Verifying payment...');
    try {
      const { data: verifyData, error: verifyError } = await supabase.functions.invoke('verify-payment', {
        body: {
          razorpay_order_id:   msg.orderId,
          razorpay_payment_id: msg.paymentId,
          razorpay_signature:  msg.signature,
        },
      });
      if (verifyError || !verifyData?.success) {
        throw new Error(verifyData?.error || verifyError?.message || 'Payment verification failed');
      }
      track('payment_succeeded', { plan: selectedPlan.id, price: selectedPlan.price });

      // If this flow began from a listing, spend one contact to unlock it now.
      if (listing?.id && getBreederId()) {
        const { data: unlockData, error: unlockError } = await supabase.functions.invoke('unlock-contact', {
          body: { breeder_id: getBreederId(), listing_id: listing.id },
        });
        if (unlockError || !unlockData?.success) {
          throw new Error(unlockData?.error || unlockError?.message || 'Could not unlock contact');
        }
        track('contact_unlocked', { listing_id: listing.id, breeder_id: getBreederId(), via: 'new_plan' });
        navigate('contactRevealed', { listing });
      } else {
        Alert.alert('🎉 Subscription active!', `Your ${selectedPlan.label} plan is ready. You can now unlock breeder contacts.`, [
          { text: 'Great!', onPress: () => navigate('home') },
        ]);
      }
    } catch (err) {
      track('payment_failed', { plan: selectedPlan.id, reason: err.message });
      Alert.alert('Payment Error', err.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
      setBusyLabel('');
    }
  };

  const handleWebViewMessage = (event) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'PAYMENT_SUCCESS') handlePaymentSuccess(msg);
      if (msg.type === 'PAYMENT_FAILED') {
        setShowPayment(false);
        track('payment_failed', { plan: selectedPlan.id, reason: msg.error });
        Alert.alert('Payment Failed', msg.error || 'Please try again.');
      }
      if (msg.type === 'PAYMENT_DISMISSED') setShowPayment(false);
    } catch (e) {
      // ignore parse errors
    }
  };

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#080a09" />

      {busy && (
        <View style={s.verifyingOverlay}>
          <ActivityIndicator color="#72e85c" size="large" />
          <Text style={s.verifyingTxt}>{busyLabel || 'Please wait...'}</Text>
        </View>
      )}

      {/* ── Razorpay WebView Modal ── */}
      <Modal visible={showPayment} animationType="slide" onRequestClose={() => setShowPayment(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#080a09' }}>
          <View style={s.modalHeader}>
            <TouchableOpacity style={s.closeBtn} onPress={() => setShowPayment(false)}>
              <Text style={s.closeTxt}>✕ Cancel</Text>
            </TouchableOpacity>
            <Text style={s.modalTitle}>Secure Payment</Text>
            <View style={{ width: 80 }} />
          </View>
          {webLoading && (
            <View style={s.webLoading}>
              <ActivityIndicator color="#72e85c" size="large" />
              <Text style={s.webLoadingTxt}>Opening Razorpay...</Text>
            </View>
          )}
          {order && (
            <WebView
              source={{ html: getRazorpayHTML(order, selectedPlan, user) }}
              onMessage={handleWebViewMessage}
              onLoadEnd={() => setWebLoading(false)}
              javaScriptEnabled
              domStorageEnabled
              style={{ flex: 1, backgroundColor: '#080a09' }}
            />
          )}
        </SafeAreaView>
      </Modal>

      {/* ── Header ── */}
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigate(listing ? 'listingDetail' : 'profile', { listing })}>
          <Text style={s.backTxt}>←</Text>
        </TouchableOpacity>
        <Text style={s.headerTitle}>{listing ? 'Unlock Contact' : 'Choose Your Plan'}</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>

        {/* Hero */}
        <View style={s.hero}>
          <Text style={s.heroPaw}>🐾</Text>
          <Text style={s.heroTitle}>{listing ? 'One tap from your new friend' : 'Choose Your Plan'}</Text>
          <Text style={s.heroSub}>Unlock verified breeder contacts directly</Text>
        </View>

        {/* Already subscribed → unlock without paying */}
        {existingSub && listing && (
          <View style={s.existingCard}>
            <Text style={s.existingTitle}>✓ You have an active {existingSub.plan} plan</Text>
            <Text style={s.existingSub}>
              {existingSub.contacts_remaining >= 999
                ? 'Unlimited contacts remaining'
                : `${existingSub.contacts_remaining} contact${existingSub.contacts_remaining === 1 ? '' : 's'} remaining`}
            </Text>
            <TouchableOpacity style={s.existingBtn} onPress={unlockWithExistingPlan} activeOpacity={0.85}>
              <Text style={s.existingBtnTxt}>🔓 Unlock this contact — free</Text>
            </TouchableOpacity>
            <Text style={s.existingOr}>or buy another plan below</Text>
          </View>
        )}

        {/* Plan cards */}
        {PLANS.map(plan => {
          const isSelected = selected === plan.id;
          return (
            <TouchableOpacity
              key={plan.id}
              style={[
                s.planCard,
                isSelected && s.planCardSelected,
                plan.popular && !isSelected && s.planCardPopular,
                plan.gold    && !isSelected && s.planCardGold,
                plan.gold    &&  isSelected && s.planCardGoldSelected,
              ]}
              onPress={() => setSelected(plan.id)}
              activeOpacity={0.85}
            >
              {plan.popular && (
                <View style={s.popularBadge}><Text style={s.popularBadgeTxt}>POPULAR</Text></View>
              )}
              <View style={s.planTop}>
                <Text style={s.planIcon}>{plan.icon}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[s.planName, plan.gold && s.planNameGold]}>{plan.label}</Text>
                  <Text style={s.planContacts}>{plan.contacts}</Text>
                </View>
              </View>
              <View style={s.priceRow}>
                <Text style={[s.planPrice, plan.gold && s.planPriceGold]}>₹{plan.price}</Text>
                <Text style={s.planPer}>/ month</Text>
              </View>
              <Text style={s.planDesc}>{plan.desc}</Text>
            </TouchableOpacity>
          );
        })}

        <View style={s.resetNote}>
          <Text style={s.resetTxt}>
            ⚠️  Unused contacts reset monthly. Unlocked contacts are yours permanently.
          </Text>
        </View>

        <View style={s.secureNote}>
          <Text style={s.secureTxt}>🔒 Secured by Razorpay · UPI · Cards · Net Banking · Wallets</Text>
        </View>

        <Text style={s.legal}>
          By subscribing you agree to GetPet's Terms of Service. Cancel anytime from your profile.
        </Text>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Sticky subscribe button */}
      <View style={s.stickyBar}>
        <View style={{ flex: 1 }}>
          <Text style={s.stickyPlan}>{selectedPlan?.label} — ₹{selectedPlan?.price}/mo</Text>
          <Text style={s.stickySub}>{selectedPlan?.contacts}</Text>
        </View>
        <TouchableOpacity style={s.subscribeBtn} onPress={startPayment} disabled={busy} activeOpacity={0.85}>
          <Text style={s.subscribeTxt}>Pay ₹{selectedPlan?.price} →</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const C = {
  bg: '#080a09', bg2: '#0f1210', surface: '#1d221d', border: 'rgba(255,255,255,0.07)',
  text: '#eef2ee', muted: '#7a8a7a', faint: '#2e382e', green: '#72e85c',
  gold: '#c8a84a', goldDim: 'rgba(200,168,74,0.10)',
};

const s = StyleSheet.create({
  safe:              { flex: 1, backgroundColor: C.bg },
  verifyingOverlay:  { ...StyleSheet.absoluteFillObject, zIndex: 100, backgroundColor: 'rgba(8,10,9,0.92)', alignItems: 'center', justifyContent: 'center', gap: 14 },
  verifyingTxt:      { color: C.muted, fontSize: 14 },
  modalHeader:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.border },
  closeBtn:          { paddingHorizontal: 12, paddingVertical: 6 },
  closeTxt:          { color: '#e24b4b', fontSize: 14, fontWeight: '600' },
  modalTitle:        { color: C.text, fontSize: 16, fontWeight: '600' },
  webLoading:        { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 10, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', gap: 14 },
  webLoadingTxt:     { color: C.muted, fontSize: 14 },
  header:            { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.border },
  backBtn:           { width: 38, height: 38, borderRadius: 19, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  backTxt:           { color: C.text, fontSize: 18 },
  headerTitle:       { color: C.text, fontSize: 17, fontWeight: '600' },
  scroll:            { paddingHorizontal: 16, paddingTop: 4 },
  hero:              { alignItems: 'center', paddingTop: 20, paddingBottom: 22 },
  heroPaw:           { fontSize: 48, marginBottom: 10 },
  heroTitle:         { color: C.text, fontSize: 24, fontWeight: '700', letterSpacing: -0.5, marginBottom: 4, textAlign: 'center' },
  heroSub:           { color: C.muted, fontSize: 13, marginBottom: 14 },
  existingCard:      { backgroundColor: 'rgba(114,232,92,0.06)', borderWidth: 1.5, borderColor: 'rgba(114,232,92,0.35)', borderRadius: 18, padding: 18, marginBottom: 18, alignItems: 'center' },
  existingTitle:     { color: C.green, fontSize: 15, fontWeight: '700', marginBottom: 4 },
  existingSub:       { color: C.muted, fontSize: 12, marginBottom: 14 },
  existingBtn:       { backgroundColor: C.green, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 20, width: '100%', alignItems: 'center' },
  existingBtnTxt:    { color: '#080a09', fontSize: 15, fontWeight: '800' },
  existingOr:        { color: C.faint, fontSize: 11, marginTop: 12 },
  planCard:          { backgroundColor: C.bg2, borderWidth: 1.5, borderColor: C.border, borderRadius: 20, padding: 20, marginBottom: 12, position: 'relative', overflow: 'hidden' },
  planCardSelected:  { borderColor: C.green, backgroundColor: 'rgba(114,232,92,0.04)' },
  planCardPopular:   { borderColor: C.green, backgroundColor: 'rgba(114,232,92,0.04)' },
  planCardGold:      { borderColor: 'rgba(200,168,74,0.4)', backgroundColor: 'rgba(200,168,74,0.04)' },
  planCardGoldSelected: { borderColor: C.gold, backgroundColor: 'rgba(200,168,74,0.06)' },
  popularBadge:      { position: 'absolute', top: 16, right: 16, backgroundColor: C.green, borderRadius: 100, paddingHorizontal: 10, paddingVertical: 3 },
  popularBadgeTxt:   { color: '#080a09', fontSize: 11, fontWeight: '700' },
  planTop:           { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  planIcon:          { fontSize: 26 },
  planName:          { fontSize: 17, fontWeight: '700', color: C.text, marginBottom: 2 },
  planNameGold:      { color: C.gold },
  planContacts:      { fontSize: 13, color: C.muted },
  priceRow:          { flexDirection: 'row', alignItems: 'baseline', gap: 4, marginBottom: 6 },
  planPrice:         { fontSize: 36, fontWeight: '700', color: C.green },
  planPriceGold:     { color: C.gold },
  planPer:           { fontSize: 13, color: C.muted },
  planDesc:          { fontSize: 12, color: C.muted, lineHeight: 18 },
  resetNote:         { backgroundColor: 'rgba(200,168,74,0.06)', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: 'rgba(200,168,74,0.15)', marginBottom: 10 },
  resetTxt:          { color: C.gold, fontSize: 12, lineHeight: 18 },
  secureNote:        { backgroundColor: C.surface, borderRadius: 10, padding: 12, marginBottom: 10, alignItems: 'center' },
  secureTxt:         { color: C.muted, fontSize: 12 },
  legal:             { color: '#2e382e', fontSize: 11, textAlign: 'center', lineHeight: 17, paddingHorizontal: 8 },
  stickyBar:         { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', backgroundColor: C.bg2, borderTopWidth: 1, borderTopColor: C.border, paddingTop: 12, paddingBottom: 32, paddingHorizontal: 16, gap: 14 },
  stickyPlan:        { color: C.text, fontSize: 14, fontWeight: '700' },
  stickySub:         { color: C.muted, fontSize: 11, marginTop: 2 },
  subscribeBtn:      { backgroundColor: C.green, borderRadius: 14, paddingHorizontal: 22, paddingVertical: 13 },
  subscribeTxt:      { color: '#080a09', fontSize: 15, fontWeight: '800' },
});
