import React, { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, SafeAreaView, StatusBar,
  KeyboardAvoidingView, Platform, ActivityIndicator,
  Animated,
} from 'react-native';
import { supabase } from '../lib/supabase';

const C = {
  bg:       '#080a09',
  bg2:      '#0f1210',
  surface:  '#1d221d',
  border:   'rgba(255,255,255,0.07)',
  border2:  'rgba(255,255,255,0.12)',
  text:     '#eef2ee',
  muted:    '#7a8a7a',
  faint:    '#2e382e',
  green:    '#72e85c',
  greenDim: 'rgba(114,232,92,0.10)',
  red:      '#e24b4b',
};

export default function LoginScreen({ onLogin }) {
  const [step,      setStep]      = useState('email'); // 'email' | 'otp'
  const [email,     setEmail]     = useState('');
  const [otp,       setOtp]       = useState(['', '', '', '', '', '']);
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState('');
  const [countdown, setCountdown] = useState(0);

  const otpRefs  = [useRef(), useRef(), useRef(), useRef(), useRef(), useRef()];
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const fadeIn = () => {
    fadeAnim.setValue(0);
    Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }).start();
  };

  const isValidEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

  // ── Send OTP to email ──
  const sendOTP = async () => {
    setError('');
    const cleanEmail = email.trim().toLowerCase();

    if (!isValidEmail(cleanEmail)) {
      setError('Please enter a valid email address');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: { shouldCreateUser: true },
      });
      if (error) throw error;

      setStep('otp');
      fadeIn();

      // 30 second resend countdown
      setCountdown(30);
      const timer = setInterval(() => {
        setCountdown(prev => {
          if (prev <= 1) { clearInterval(timer); return 0; }
          return prev - 1;
        });
      }, 1000);

    } catch (err) {
      setError(err.message || 'Failed to send code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // ── Verify OTP ──
  const verifyOTP = async () => {
    const code = otp.join('');
    if (code.length !== 6) {
      setError('Please enter the complete 6-digit code');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: code,
        type:  'email',
      });
      if (error) throw error;

      onLogin(data.user);

    } catch (err) {
      setError('Invalid or expired code. Please try again.');
      setOtp(['', '', '', '', '', '']);
      otpRefs[0].current?.focus();
    } finally {
      setLoading(false);
    }
  };

  // ── OTP input handling ──
  const handleOtpChange = (val, idx) => {
    const digit = val.replace(/[^0-9]/g, '').slice(-1);
    const newOtp = [...otp];
    newOtp[idx] = digit;
    setOtp(newOtp);
    setError('');

    if (digit && idx < 5) {
      otpRefs[idx + 1].current?.focus();
    }
  };

  const handleOtpKeyPress = (e, idx) => {
    if (e.nativeEvent.key === 'Backspace' && !otp[idx] && idx > 0) {
      otpRefs[idx - 1].current?.focus();
    }
  };

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={s.container}>

          {/* Logo */}
          <View style={s.logoWrap}>
            <View style={s.logoBox}>
              <Text style={s.logoPaw}>🐾</Text>
            </View>
            <View style={s.nameRow}>
              <Text style={s.nameGet}>Get</Text>
              <Text style={s.namePet}>Pet</Text>
            </View>
          </View>

          {/* ── STEP 1: Email input ── */}
          {step === 'email' && (
            <View style={s.card}>
              <Text style={s.title}>Welcome 👋</Text>
              <Text style={s.subtitle}>
                Enter your email to get started.{'\n'}We'll send you a 6-digit login code.
              </Text>

              <View style={s.inputWrap}>
                <Text style={s.inputIcon}>✉️</Text>
                <TextInput
                  style={s.emailInput}
                  placeholder="you@example.com"
                  placeholderTextColor={C.muted}
                  value={email}
                  onChangeText={t => { setEmail(t); setError(''); }}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoFocus
                />
              </View>

              {error ? <Text style={s.errorTxt}>{error}</Text> : null}

              <TouchableOpacity
                style={[s.primaryBtn, (loading || !email) && s.primaryBtnDisabled]}
                onPress={sendOTP}
                disabled={loading || !email}
                activeOpacity={0.85}
              >
                {loading
                  ? <ActivityIndicator color="#080a09" />
                  : <Text style={s.primaryBtnTxt}>Send Code →</Text>
                }
              </TouchableOpacity>

              <Text style={s.legalTxt}>
                By continuing you agree to GetPet's Terms of Service and Privacy Policy
              </Text>
            </View>
          )}

          {/* ── STEP 2: OTP input ── */}
          {step === 'otp' && (
            <Animated.View style={[s.card, { opacity: fadeAnim }]}>
              <Text style={s.title}>Check your inbox 📬</Text>
              <Text style={s.subtitle}>
                We sent a 6-digit code to{'\n'}
                <Text style={{ color: C.green, fontWeight: '600' }}>
                  {email.trim().toLowerCase()}
                </Text>
              </Text>

              <View style={s.otpRow}>
                {otp.map((digit, idx) => (
                  <TextInput
                    key={idx}
                    ref={otpRefs[idx]}
                    style={[s.otpBox, digit && s.otpBoxFilled]}
                    value={digit}
                    onChangeText={val => handleOtpChange(val, idx)}
                    onKeyPress={e => handleOtpKeyPress(e, idx)}
                    keyboardType="number-pad"
                    maxLength={1}
                    selectTextOnFocus
                  />
                ))}
              </View>

              {error ? <Text style={s.errorTxt}>{error}</Text> : null}

              <TouchableOpacity
                style={[s.primaryBtn, (loading || otp.join('').length !== 6) && s.primaryBtnDisabled]}
                onPress={verifyOTP}
                disabled={loading || otp.join('').length !== 6}
                activeOpacity={0.85}
              >
                {loading
                  ? <ActivityIndicator color="#080a09" />
                  : <Text style={s.primaryBtnTxt}>Verify & Continue →</Text>
                }
              </TouchableOpacity>

              <View style={s.resendRow}>
                <Text style={s.resendTxt}>Didn't receive it? </Text>
                {countdown > 0 ? (
                  <Text style={s.resendCount}>Resend in {countdown}s</Text>
                ) : (
                  <TouchableOpacity onPress={sendOTP}>
                    <Text style={s.resendLink}>Resend code</Text>
                  </TouchableOpacity>
                )}
              </View>
              <Text style={s.spamHint}>Check your spam folder if you don't see it</Text>

              <TouchableOpacity
                style={s.changeBtn}
                onPress={() => { setStep('email'); setOtp(['','','','','','']); setError(''); }}
              >
                <Text style={s.changeTxt}>← Change email</Text>
              </TouchableOpacity>
            </Animated.View>
          )}

        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:      { flex: 1, backgroundColor: C.bg },
  container: { flex: 1, paddingHorizontal: 24, justifyContent: 'center' },

  // Logo
  logoWrap: { alignItems: 'center', marginBottom: 36 },
  logoBox: {
    width: 72, height: 72, borderRadius: 22,
    backgroundColor: '#111a12',
    borderWidth: 1, borderColor: 'rgba(114,232,92,0.25)',
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 14,
    shadowColor: '#72e85c', shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35, shadowRadius: 16, elevation: 8,
  },
  logoPaw: { fontSize: 34 },
  nameRow: { flexDirection: 'row', alignItems: 'baseline' },
  nameGet: { fontSize: 36, fontWeight: '700', color: C.text, letterSpacing: -1 },
  namePet: { fontSize: 36, fontWeight: '700', color: C.green, letterSpacing: -1 },

  // Card
  card: {
    backgroundColor: C.bg2,
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: C.border,
  },
  title:    { color: C.text, fontSize: 22, fontWeight: '700', marginBottom: 8 },
  subtitle: { color: C.muted, fontSize: 14, lineHeight: 21, marginBottom: 24 },

  // Email input
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.surface,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: C.border2,
    marginBottom: 16,
    paddingHorizontal: 14,
  },
  inputIcon:  { fontSize: 16, marginRight: 10 },
  emailInput: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 16,
    color: C.text,
  },

  // OTP boxes
  otpRow: { flexDirection: 'row', gap: 10, justifyContent: 'center', marginBottom: 20 },
  otpBox: {
    width: 46, height: 54,
    borderRadius: 14,
    backgroundColor: C.surface,
    borderWidth: 1.5,
    borderColor: C.border2,
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '700',
    color: C.text,
  },
  otpBoxFilled: {
    borderColor: C.green,
    backgroundColor: C.greenDim,
  },

  // Error
  errorTxt: { color: C.red, fontSize: 13, marginBottom: 12, textAlign: 'center' },

  // Primary button
  primaryBtn: {
    backgroundColor: C.green,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 16,
  },
  primaryBtnDisabled: { backgroundColor: C.faint },
  primaryBtnTxt:      { color: '#080a09', fontSize: 16, fontWeight: '800' },

  // Resend
  resendRow:   { flexDirection: 'row', justifyContent: 'center', marginBottom: 6 },
  resendTxt:   { color: C.muted, fontSize: 13 },
  resendCount: { color: C.muted, fontSize: 13 },
  resendLink:  { color: C.green, fontSize: 13, fontWeight: '600' },
  spamHint:    { color: C.faint, fontSize: 11, textAlign: 'center', marginBottom: 10 },

  // Change email
  changeBtn: { alignItems: 'center', paddingVertical: 6 },
  changeTxt: { color: C.muted, fontSize: 13 },

  // Legal
  legalTxt: { color: C.faint, fontSize: 11, textAlign: 'center', lineHeight: 16 },
});