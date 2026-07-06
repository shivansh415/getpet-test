import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, SafeAreaView, StatusBar, ActivityIndicator, Alert,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import * as Location from 'expo-location';
import { supabase } from '../lib/supabase';

const C = {
  bg: '#080a09', bg2: '#0f1210', surface: '#1d221d', border: 'rgba(255,255,255,0.10)',
  text: '#eef2ee', muted: '#7a8a7a', faint: '#2e382e', green: '#72e85c', red: '#e24b4b',
};

// Indian mobile: 10 digits, optional +91 / 0 prefix
const isValidPhone = (p) => /^(\+?91|0)?[6-9]\d{9}$/.test((p || '').replace(/[\s-]/g, ''));
const normalizePhone = (p) => {
  const digits = (p || '').replace(/\D/g, '').slice(-10);
  return digits ? `+91${digits}` : null;
};

export default function EditProfileScreen({ navigate, user, role, onProfileUpdated, onAccountDeleted }) {
  const [name,  setName]  = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone ? user.phone.replace(/^\+91/, '') : '');
  const [city,  setCity]  = useState(user?.city || '');
  const [saving, setSaving] = useState(false);

  const [pw1, setPw1] = useState('');
  const [pw2, setPw2] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  // Breeder exact location (paywalled reveal after unlock)
  const [locSet,  setLocSet]  = useState(false);
  const [locBusy, setLocBusy] = useState(false);

  useEffect(() => {
    if (role !== 'breeder' || !user?.id) return;
    (async () => {
      const { data } = await supabase
        .from('breeders')
        .select('exact_lat, exact_lng')
        .eq('user_id', user.id)
        .maybeSingle();
      if (data?.exact_lat != null && data?.exact_lng != null) setLocSet(true);
    })();
  }, [role, user?.id]);

  const captureLocation = async () => {
    setLocBusy(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Allow location access so buyers who unlock you can find you.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const lat = Number(pos.coords.latitude.toFixed(6));
      const lng = Number(pos.coords.longitude.toFixed(6));

      // Ensure a breeder row exists, then store the exact point.
      const { data: existing } = await supabase
        .from('breeders').select('id').eq('user_id', user.id).maybeSingle();
      if (existing) {
        const { error } = await supabase
          .from('breeders').update({ exact_lat: lat, exact_lng: lng }).eq('id', existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('breeders').insert({
          user_id: user.id, name: name.trim() || 'Breeder',
          verified: false, city: city.trim() || null,
          member_since: new Date().getFullYear(),
          exact_lat: lat, exact_lng: lng,
        });
        if (error) throw error;
      }
      setLocSet(true);
      Alert.alert('Location saved', 'Buyers who unlock your contact will now see your exact location on the map.');
    } catch (err) {
      Alert.alert('Could not get location', err.message || 'Please try again.');
    } finally {
      setLocBusy(false);
    }
  };

  const saveProfile = async () => {
    if (!name.trim()) { Alert.alert('Name required', 'Please enter your name.'); return; }
    if (phone && !isValidPhone(phone)) {
      Alert.alert('Invalid phone', 'Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    setSaving(true);
    try {
      const normalized = phone ? normalizePhone(phone) : null;
      // Profile writes go through a SECURITY DEFINER RPC (email/phone aren't
      // column-granted to the authenticated role). Omitting p_role keeps it.
      const { data, error } = await supabase.rpc('upsert_my_profile', {
        p_name:  name.trim(),
        p_city:  city.trim() || null,
        p_phone: normalized,
      });
      if (error) throw error;

      // Keep the breeder row's public name/city in sync if one exists.
      if (role === 'breeder') {
        await supabase
          .from('breeders')
          .update({ name: name.trim(), city: city.trim() || null })
          .eq('user_id', user.id);
      }

      onProfileUpdated?.(Array.isArray(data) ? data[0] : data);
      Alert.alert('Saved', 'Your profile has been updated.', [
        { text: 'OK', onPress: () => navigate('profile') },
      ]);
    } catch (err) {
      Alert.alert('Could not save', err.message || 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const isStrongPw = (p) => p.length >= 8 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p);

  const deleteAccount = () => {
    Alert.alert(
      'Delete account?',
      'This permanently deletes your account, listings, subscriptions and all your data. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete forever',
          style: 'destructive',
          onPress: async () => {
            try {
              const { data, error } = await supabase.functions.invoke('delete-account', { body: {} });
              if (error || !data?.success) throw new Error(data?.error || error?.message || 'Could not delete account');
              await supabase.auth.signOut();
              onAccountDeleted?.();
            } catch (err) {
              Alert.alert('Could not delete account', err.message || 'Please try again.');
            }
          },
        },
      ],
    );
  };

  const changePassword = async () => {
    if (!isStrongPw(pw1)) { Alert.alert('Weak password', 'Password needs 8+ characters with an uppercase letter, a lowercase letter and a number.'); return; }
    if (pw1 !== pw2)      { Alert.alert('Mismatch', 'The two passwords do not match.'); return; }
    setPwSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: pw1 });
      if (error) throw error;
      setPw1(''); setPw2('');
      Alert.alert('Password changed', 'Your password has been updated.');
    } catch (err) {
      Alert.alert('Could not change password', err.message || 'Please try again.');
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigate('profile')}>
          <Text style={s.backTxt}>←</Text>
        </TouchableOpacity>
        <Text style={s.headerTitle}>Edit Profile</Text>
        <View style={{ width: 38 }} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: 16 }} showsVerticalScrollIndicator={false}>

          <Text style={s.section}>ACCOUNT</Text>
          <View style={s.card}>
            <Text style={s.label}>Email</Text>
            <View style={[s.input, s.inputDisabled]}>
              <Text style={s.inputDisabledTxt}>{user?.email}</Text>
            </View>

            <Text style={s.label}>Full name</Text>
            <TextInput style={s.input} value={name} onChangeText={setName}
              placeholder="Your name" placeholderTextColor={C.muted} maxLength={50} />

            <Text style={s.label}>
              Phone {role === 'breeder' ? <Text style={{ color: C.green }}>(shown to buyers who unlock you)</Text> : <Text style={s.optional}>(optional)</Text>}
            </Text>
            <View style={s.phoneRow}>
              <View style={s.phonePrefix}><Text style={s.phonePrefixTxt}>+91</Text></View>
              <TextInput style={[s.input, { flex: 1, marginBottom: 0 }]} value={phone}
                onChangeText={setPhone} placeholder="10-digit mobile" placeholderTextColor={C.muted}
                keyboardType="number-pad" maxLength={10} />
            </View>

            <Text style={[s.label, { marginTop: 16 }]}>
              City {role === 'breeder' ? <Text style={{ color: C.green }}>(where buyers meet you)</Text> : <Text style={s.optional}>(optional)</Text>}
            </Text>
            <TextInput style={s.input} value={city} onChangeText={setCity}
              placeholder="e.g. Pune" placeholderTextColor={C.muted} maxLength={40} />

            <TouchableOpacity style={[s.saveBtn, saving && s.btnDisabled]} onPress={saveProfile} disabled={saving}>
              {saving ? <ActivityIndicator color="#080a09" /> : <Text style={s.saveTxt}>Save Changes</Text>}
            </TouchableOpacity>
          </View>

          {role === 'breeder' && (
            <>
              <Text style={s.section}>EXACT LOCATION</Text>
              <View style={s.card}>
                <Text style={s.locHint}>
                  {locSet
                    ? '✓ Your exact location is set. Buyers who unlock your contact see it on the map.'
                    : 'Buyers pay to see your exact location on a map. Set it once from where you meet buyers.'}
                </Text>
                <TouchableOpacity style={[s.saveBtn, locBusy && s.btnDisabled]} onPress={captureLocation} disabled={locBusy}>
                  {locBusy ? <ActivityIndicator color="#080a09" /> : <Text style={s.saveTxt}>{locSet ? 'Update My Location' : 'Use My Current Location'}</Text>}
                </TouchableOpacity>
              </View>
            </>
          )}

          <Text style={s.section}>CHANGE PASSWORD</Text>
          <View style={s.card}>
            <Text style={s.label}>New password</Text>
            <TextInput style={s.input} value={pw1} onChangeText={setPw1}
              placeholder="Min 8 chars, with a capital & a number" placeholderTextColor={C.muted}
              secureTextEntry autoCapitalize="none" />
            <Text style={s.label}>Confirm new password</Text>
            <TextInput style={s.input} value={pw2} onChangeText={setPw2}
              placeholder="Re-enter password" placeholderTextColor={C.muted}
              secureTextEntry autoCapitalize="none" />
            <TouchableOpacity style={[s.saveBtn, s.pwBtn, pwSaving && s.btnDisabled]} onPress={changePassword} disabled={pwSaving}>
              {pwSaving ? <ActivityIndicator color="#080a09" /> : <Text style={s.saveTxt}>Update Password</Text>}
            </TouchableOpacity>
          </View>

          <Text style={s.section}>DANGER ZONE</Text>
          <View style={s.card}>
            <Text style={s.locHint}>Permanently delete your account and all your data. This cannot be undone.</Text>
            <TouchableOpacity style={s.deleteBtn} onPress={deleteAccount}>
              <Text style={s.deleteTxt}>Delete My Account</Text>
            </TouchableOpacity>
          </View>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:        { flex: 1, backgroundColor: C.bg },
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)' },
  backBtn:     { width: 38, height: 38, borderRadius: 19, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  backTxt:     { color: C.text, fontSize: 18 },
  headerTitle: { color: C.text, fontSize: 17, fontWeight: '600' },
  section:     { color: C.muted, fontSize: 10, fontWeight: '700', letterSpacing: 1.5, marginTop: 8, marginBottom: 10 },
  card:        { backgroundColor: C.bg2, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', padding: 16, marginBottom: 8 },
  label:       { color: C.text, fontSize: 13, fontWeight: '600', marginBottom: 8 },
  optional:    { color: C.muted, fontWeight: '400' },
  locHint:     { color: C.muted, fontSize: 13, lineHeight: 19, marginBottom: 14 },
  input:       { backgroundColor: C.surface, borderRadius: 12, borderWidth: 1, borderColor: C.border, paddingHorizontal: 14, paddingVertical: 12, color: C.text, fontSize: 15, marginBottom: 16 },
  inputDisabled:{ justifyContent: 'center', backgroundColor: '#14181400' },
  inputDisabledTxt: { color: C.muted, fontSize: 15 },
  phoneRow:    { flexDirection: 'row', alignItems: 'center', gap: 8 },
  phonePrefix: { backgroundColor: C.surface, borderRadius: 12, borderWidth: 1, borderColor: C.border, paddingHorizontal: 14, paddingVertical: 12 },
  phonePrefixTxt: { color: C.text, fontSize: 15 },
  saveBtn:     { backgroundColor: C.green, borderRadius: 12, paddingVertical: 15, alignItems: 'center', marginTop: 8 },
  pwBtn:       { backgroundColor: C.green },
  btnDisabled: { backgroundColor: C.faint },
  saveTxt:     { color: '#080a09', fontSize: 15, fontWeight: '800' },
  deleteBtn:   { borderRadius: 12, paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(226,75,75,0.4)', backgroundColor: 'rgba(226,75,75,0.06)' },
  deleteTxt:   { color: C.red, fontSize: 15, fontWeight: '700' },
});
