import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, SafeAreaView, StatusBar,
  KeyboardAvoidingView, Platform, ActivityIndicator, Alert,
} from 'react-native';
import { supabase } from '../lib/supabase';
import { track } from '../lib/analytics';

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

export default function LoginScreen() {
  const [mode,     setMode]     = useState('signin'); // 'signin' | 'signup'
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [showPw,   setShowPw]   = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');

  const isSignup     = mode === 'signup';
  const isValidEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());
  // Server requires 8+ chars with lower, upper and a digit — validate up front on signup.
  const isStrongPw   = (p) => p.length >= 8 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p);
  const canSubmit    = isValidEmail(email) && (isSignup ? isStrongPw(password) : password.length >= 1) && !loading;

  const submit = async () => {
    setError('');
    const cleanEmail = email.trim().toLowerCase();

    if (!isValidEmail(cleanEmail)) {
      setError('Please enter a valid email address');
      return;
    }
    if (isSignup && !isStrongPw(password)) {
      setError('Password needs 8+ characters with an uppercase letter, a lowercase letter and a number.');
      return;
    }

    setLoading(true);
    try {
      if (isSignup) {
        const { error } = await supabase.auth.signUp({ email: cleanEmail, password });
        if (error) throw error;
        track('signup', { method: 'password' });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (error) throw error;
        track('login', { method: 'password' });
      }
      // App.js reacts to the auth state change — nothing else to do here.
    } catch (err) {
      const msg = err?.message || '';
      if (/already registered/i.test(msg)) {
        setError('This email already has an account. Try signing in instead.');
      } else if (/invalid login credentials/i.test(msg)) {
        setError('Wrong email or password. New here? Tap "Create account" below.');
      } else if (/password/i.test(msg) && /weak|short|character/i.test(msg)) {
        setError('Password needs 8+ characters with an uppercase letter, a lowercase letter and a number.');
      } else {
        setError(msg || 'Something went wrong. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const forgotPassword = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      setError('Enter your email above first, then tap "Forgot password".');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail);
      if (error) throw error;
      Alert.alert(
        'Check your email 📬',
        `If an account exists for ${cleanEmail}, we've sent a link to reset your password. Open it, set a new password, then come back and sign in.`,
      );
    } catch (err) {
      setError(err.message || 'Could not send reset email. Please try again.');
    } finally {
      setLoading(false);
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

          <View style={s.card}>
            <Text style={s.title}>{isSignup ? 'Create account 🐾' : 'Welcome back 👋'}</Text>
            <Text style={s.subtitle}>
              {isSignup
                ? 'Sign up with your email and a password\nto find your new family member.'
                : 'Sign in with your email and password\nto continue.'}
            </Text>

            <View style={s.inputWrap}>
              <Text style={s.inputIcon}>✉️</Text>
              <TextInput
                style={s.input}
                placeholder="you@example.com"
                placeholderTextColor={C.muted}
                value={email}
                onChangeText={t => { setEmail(t); setError(''); }}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <View style={s.inputWrap}>
              <Text style={s.inputIcon}>🔒</Text>
              <TextInput
                style={s.input}
                placeholder={isSignup ? 'Choose a password (min 8 chars)' : 'Password'}
                placeholderTextColor={C.muted}
                value={password}
                onChangeText={t => { setPassword(t); setError(''); }}
                secureTextEntry={!showPw}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TouchableOpacity onPress={() => setShowPw(v => !v)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Text style={{ fontSize: 15 }}>{showPw ? '🙈' : '👁️'}</Text>
              </TouchableOpacity>
            </View>

            {error ? <Text style={s.errorTxt}>{error}</Text> : null}

            <TouchableOpacity
              style={[s.primaryBtn, !canSubmit && s.primaryBtnDisabled]}
              onPress={submit}
              disabled={!canSubmit}
              activeOpacity={0.85}
            >
              {loading
                ? <ActivityIndicator color="#080a09" />
                : <Text style={s.primaryBtnTxt}>{isSignup ? 'Create Account →' : 'Sign In →'}</Text>
              }
            </TouchableOpacity>

            <View style={s.switchRow}>
              <Text style={s.switchTxt}>
                {isSignup ? 'Already have an account? ' : "Don't have an account? "}
              </Text>
              <TouchableOpacity onPress={() => { setMode(isSignup ? 'signin' : 'signup'); setError(''); }}>
                <Text style={s.switchLink}>{isSignup ? 'Sign in' : 'Create account'}</Text>
              </TouchableOpacity>
            </View>

            {!isSignup && (
              <TouchableOpacity style={s.forgotBtn} onPress={forgotPassword} disabled={loading}>
                <Text style={s.forgotTxt}>Forgot password?</Text>
              </TouchableOpacity>
            )}

            <Text style={s.legalTxt}>
              By continuing you agree to GetPet's Terms of Service and Privacy Policy
            </Text>
          </View>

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

  // Inputs
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.surface,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: C.border2,
    marginBottom: 14,
    paddingHorizontal: 14,
  },
  inputIcon: { fontSize: 16, marginRight: 10 },
  input: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 16,
    color: C.text,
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
    marginTop: 4,
  },
  primaryBtnDisabled: { backgroundColor: C.faint },
  primaryBtnTxt:      { color: '#080a09', fontSize: 16, fontWeight: '800' },

  // Mode switch
  switchRow:  { flexDirection: 'row', justifyContent: 'center', marginBottom: 10 },
  switchTxt:  { color: C.muted, fontSize: 13 },
  switchLink: { color: C.green, fontSize: 13, fontWeight: '600' },
  forgotBtn:  { alignItems: 'center', marginBottom: 14 },
  forgotTxt:  { color: C.muted, fontSize: 13, textDecorationLine: 'underline' },

  // Legal
  legalTxt: { color: C.faint, fontSize: 11, textAlign: 'center', lineHeight: 16 },
});
