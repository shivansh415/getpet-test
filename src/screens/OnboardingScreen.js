import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, TouchableOpacity,
  StyleSheet, Animated, SafeAreaView,
} from 'react-native';

export default function OnboardingScreen({ onComplete }) {
  const [selected, setSelected] = useState(null);
  const fadeAnim  = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.container}>

        <TouchableOpacity style={s.skipBtn} onPress={() => onComplete('buyer')}>
          <Text style={s.skipTxt}>Skip</Text>
        </TouchableOpacity>

        <View style={s.dots}>
          <View style={[s.dot, s.dotDone]} />
          <View style={[s.dot, s.dotDone]} />
          <View style={s.dot} />
        </View>

        <Animated.View style={[s.inner, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>

          {/* Logo */}
          <View style={s.logoWrap}>
            <View style={s.logoBox}>
              <Text style={s.logoPaw}>🐾</Text>
            </View>
          </View>

          <Text style={s.heading}>Who are you{'\n'}here as?</Text>
          <Text style={s.sub}>Choose your role. You can switch anytime from your profile.</Text>

          {/* ── Buyer Card ── */}
          <TouchableOpacity
            style={[s.card, selected === 'buyer' && s.cardBuyerActive]}
            onPress={() => setSelected('buyer')}
            activeOpacity={0.85}
          >
            {/* Top row */}
            <View style={s.cardTop}>
              <View style={[s.iconBox, selected === 'buyer' && s.iconBoxGreen]}>
                <Text style={s.iconEmoji}>🐾</Text>
              </View>
              <View style={s.cardTexts}>
                <Text style={s.cardTitle}>I'm looking for a pet</Text>
                <Text style={s.cardDesc}>Browse verified listings and connect with genuine breeders near you.</Text>
              </View>
              {selected === 'buyer' && (
                <View style={s.checkGreen}>
                  <Text style={s.checkTxt}>✓</Text>
                </View>
              )}
            </View>
            {/* Tags */}
            <View style={s.tagRow}>
              <View style={s.tag}><Text style={s.tagTxt}>🔍 Browse</Text></View>
              <View style={s.tag}><Text style={s.tagTxt}>💬 Connect</Text></View>
              <View style={s.tag}><Text style={s.tagTxt}>🐕 Adopt</Text></View>
            </View>
          </TouchableOpacity>

          {/* ── Breeder Card ── */}
          <TouchableOpacity
            style={[s.card, selected === 'breeder' && s.cardBreederActive]}
            onPress={() => setSelected('breeder')}
            activeOpacity={0.85}
          >
            {/* Top row */}
            <View style={s.cardTop}>
              <View style={[s.iconBox, s.iconBoxGold, selected === 'breeder' && s.iconBoxGoldActive]}>
                <Text style={s.iconEmoji}>🏠</Text>
              </View>
              <View style={s.cardTexts}>
                <Text style={s.cardTitle}>I'm a Breeder / Seller</Text>
                <Text style={s.cardDesc}>List your pets for free. Get verified once, reach thousands of buyers.</Text>
              </View>
              {selected === 'breeder' && (
                <View style={s.checkGold}>
                  <Text style={s.checkTxt}>✓</Text>
                </View>
              )}
            </View>
            {/* Tags */}
            <View style={s.tagRow}>
              <View style={s.tag}><Text style={s.tagTxt}>📸 List Free</Text></View>
              <View style={s.tag}><Text style={s.tagTxt}>✓ Get Verified</Text></View>
              <View style={s.tag}><Text style={s.tagTxt}>📈 Grow</Text></View>
            </View>
          </TouchableOpacity>

          {/* CTA */}
          <View style={s.ctaWrap}>
            <TouchableOpacity
              style={[
                s.cta,
                !selected          && s.ctaDisabled,
                selected==='breeder'&& s.ctaGold,
              ]}
              onPress={() => selected && onComplete(selected)}
              activeOpacity={0.85}
            >
              <Text style={s.ctaTxt}>
                {selected === 'buyer'    ? '🐾  Continue as Buyer →'   :
                 selected === 'breeder'  ? '🏠  Continue as Breeder →' :
                 'Select a role to continue'}
              </Text>
            </TouchableOpacity>
          </View>

        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:      { flex: 1, backgroundColor: '#080a09' },
  container: { flex: 1, paddingHorizontal: 24, paddingTop: 16 },
  skipBtn:   { position: 'absolute', top: 16, right: 24, zIndex: 10, padding: 8 },
  skipTxt:   { fontSize: 14, color: '#7a8a7a' },
  dots:      { flexDirection: 'row', gap: 4, marginBottom: 20, marginTop: 8 },
  dot:       { flex: 1, height: 3, borderRadius: 2, backgroundColor: '#2e382e' },
  dotDone:   { backgroundColor: '#72e85c' },
  inner:     { flex: 1 },

  // Logo
  logoWrap:  { alignItems: 'center', marginBottom: 20 },
  logoBox:   { width: 64, height: 64, borderRadius: 20, backgroundColor: '#111a12', borderWidth: 1, borderColor: 'rgba(114,232,92,0.25)', alignItems: 'center', justifyContent: 'center' },
  logoPaw:   { fontSize: 30 },

  // Heading
  heading:   { fontSize: 32, fontWeight: '700', color: '#eef2ee', letterSpacing: -1, lineHeight: 40, marginBottom: 8 },
  sub:       { fontSize: 13, color: '#7a8a7a', lineHeight: 20, marginBottom: 20 },

  // Card
  card:      { backgroundColor: '#0f1210', borderRadius: 20, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.07)', padding: 16, marginBottom: 12 },
  cardBuyerActive:   { borderColor: '#72e85c', backgroundColor: 'rgba(114,232,92,0.04)' },
  cardBreederActive: { borderColor: '#c8a84a', backgroundColor: 'rgba(200,168,74,0.04)' },

  // Card top row
  cardTop:   { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 12 },
  cardTexts: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#eef2ee', marginBottom: 4 },
  cardDesc:  { fontSize: 12, color: '#7a8a7a', lineHeight: 17 },

  // Icon box
  iconBox:          { width: 44, height: 44, borderRadius: 12, backgroundColor: 'rgba(114,232,92,0.10)', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  iconBoxGreen:     { backgroundColor: 'rgba(114,232,92,0.20)' },
  iconBoxGold:      { backgroundColor: 'rgba(200,168,74,0.10)' },
  iconBoxGoldActive:{ backgroundColor: 'rgba(200,168,74,0.20)' },
  iconEmoji:        { fontSize: 22 },

  // Check mark
  checkGreen:  { width: 24, height: 24, borderRadius: 12, backgroundColor: '#72e85c', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  checkGold:   { width: 24, height: 24, borderRadius: 12, backgroundColor: '#c8a84a', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  checkTxt:    { color: '#080a09', fontSize: 12, fontWeight: '800' },

  // Tags
  tagRow:    { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  tag:       { backgroundColor: '#1d221d', borderRadius: 100, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  tagTxt:    { color: '#7a8a7a', fontSize: 11 },

  // CTA
  ctaWrap:     { marginTop: 'auto', paddingBottom: 24 },
  cta:         { backgroundColor: '#72e85c', borderRadius: 16, padding: 17, alignItems: 'center' },
  ctaGold:     { backgroundColor: '#c8a84a' },
  ctaDisabled: { backgroundColor: '#2e382e' },
  ctaTxt:      { fontSize: 15, fontWeight: '700', color: '#080a09' },
});