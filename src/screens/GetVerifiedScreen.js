import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  SafeAreaView, StatusBar, Image, Alert, ActivityIndicator,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { supabase } from '../lib/supabase';

const DOC_CATEGORIES = [
  { key: 'shop',    label: 'Shop / Kennel Photos',        icon: '🏠', desc: 'Photos of your shop or home kennel' },
  { key: 'kci',     label: 'KCI / TICA Certificate',      icon: '📜', desc: 'Registration certificate from KCI or TICA' },
  { key: 'vaccine', label: 'Vaccination Records',          icon: '💉', desc: 'Vaccination certificates of your pets' },
  { key: 'govid',   label: 'Government ID',                icon: '🪪', desc: 'Aadhaar, PAN, or any govt-issued ID' },
  { key: 'other',   label: 'Other Supporting Documents',   icon: '📁', desc: 'Any other proof — health certs, awards, etc.' },
];

async function compressAndBase64(uri) {
  const compressed = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: 1080 } }],
    { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG },
  );
  const resp   = await fetch(compressed.uri);
  const blob   = await resp.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result.split(',')[1]);
    reader.onerror   = reject;
    reader.readAsDataURL(blob);
  });
}

async function uploadDoc(uri) {
  const base64 = await compressAndBase64(uri);
  const { data, error } = await supabase.functions.invoke('upload-image', {
    body: { image: base64, filename: `verify_${Date.now()}.jpg` },
  });
  if (error || !data?.url) throw new Error(data?.error || 'Upload failed');
  return data.url;
}

export default function GetVerifiedScreen({ navigate, user }) {
  const [photos,    setPhotos]    = useState([]); // [{ uri, category }]
  const [uploading, setUploading] = useState(false);
  const [step,      setStep]      = useState('');
  const [progress,  setProgress]  = useState(0);

  const totalPhotos = photos.length;
  const canSubmit   = totalPhotos >= 5 && totalPhotos <= 10;

  const pickPhotos = async (category) => {
    if (totalPhotos >= 10) {
      Alert.alert('Max 10 documents', 'You have already added the maximum 10 documents.');
      return;
    }
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please allow access to your photo library.');
      return;
    }
    const remaining = 10 - totalPhotos;
    const result    = await ImagePicker.launchImageLibraryAsync({
      mediaTypes:            ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      quality:               1,
      selectionLimit:        remaining,
    });
    if (!result.canceled && result.assets.length > 0) {
      const newItems = result.assets.map(a => ({ uri: a.uri, category }));
      setPhotos(prev => [...prev, ...newItems].slice(0, 10));
    }
  };

  const removePhoto = (idx) => setPhotos(prev => prev.filter((_, i) => i !== idx));

  const handleSubmit = async () => {
    if (!canSubmit) {
      Alert.alert('Not enough documents', 'Please upload at least 5 documents before submitting.');
      return;
    }
    setUploading(true);
    setProgress(0);
    try {
      // 1. Get breeder record
      setStep('Finding your profile...');
      const { data: breederData, error: breederErr } = await supabase
        .from('breeders')
        .select('id')
        .eq('user_id', user?.id)
        .single();
      if (breederErr || !breederData) throw new Error('Could not find your breeder profile.');

      // 2. Upload each document
      const urls = [];
      for (let i = 0; i < photos.length; i++) {
        setStep(`Uploading document ${i + 1} of ${photos.length}...`);
        const url = await uploadDoc(photos[i].uri);
        urls.push(url);
        setProgress(Math.round(((i + 1) / photos.length) * 80));
      }

      // 3. Insert verification request
      setStep('Submitting application...');
      setProgress(90);
      const { error: insertErr } = await supabase
        .from('verification_requests')
        .insert({
          breeder_id: breederData.id,
          documents:  urls,
          status:     'pending',
        });
      if (insertErr) throw insertErr;

      setProgress(100);
      setUploading(false);
      Alert.alert(
        '✅ Application Submitted!',
        'Our team will review your documents within 2-3 business days. You\'ll get notified once verified.',
        [{ text: 'Back to Dashboard', onPress: () => navigate('home') }],
      );
    } catch (err) {
      setUploading(false);
      Alert.alert('Submission Failed', err.message || 'Something went wrong. Please try again.');
    }
  };

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#080a09" />

      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigate('home')}>
          <Text style={s.backTxt}>←</Text>
        </TouchableOpacity>
        <Text style={s.headerTitle}>Get Verified</Text>
        <View style={{ width: 38 }} />
      </View>

      {/* Upload overlay */}
      {uploading && (
        <View style={s.overlay}>
          <View style={s.overlayCard}>
            <ActivityIndicator color="#72e85c" size="large" />
            <Text style={s.overlayStep}>{step}</Text>
            <View style={s.progTrack}>
              <View style={[s.progFill, { width: `${progress}%` }]} />
            </View>
            <Text style={s.progPct}>{progress}%</Text>
          </View>
        </View>
      )}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>

          {/* Hero */}
          <View style={s.hero}>
            <View style={s.heroBadge}>
              <View style={s.blueTick}><Text style={s.blueTickTxt}>✓</Text></View>
              <Text style={s.heroTitle}>Get Verified</Text>
            </View>
            <Text style={s.heroSub}>
              Upload your documents for review. Once approved, you'll get a blue verified tick on all your listings — building instant trust with buyers.
            </Text>
            <View style={s.countPill}>
              <Text style={[s.countTxt, totalPhotos >= 5 && s.countTxtGood]}>
                {totalPhotos} / 10 documents added
                {totalPhotos < 5 ? `  ·  ${5 - totalPhotos} more required` : '  ·  Ready to submit'}
              </Text>
            </View>
          </View>

          {/* Document categories */}
          {DOC_CATEGORIES.map(cat => {
            const catPhotos = photos.filter(p => p.category === cat.key);
            return (
              <View key={cat.key} style={s.catSection}>
                <View style={s.catHeader}>
                  <Text style={s.catIcon}>{cat.icon}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={s.catLabel}>{cat.label}</Text>
                    <Text style={s.catDesc}>{cat.desc}</Text>
                  </View>
                  <TouchableOpacity
                    style={[s.addBtn, totalPhotos >= 10 && s.addBtnDisabled]}
                    onPress={() => pickPhotos(cat.key)}
                    disabled={totalPhotos >= 10}
                  >
                    <Text style={s.addBtnTxt}>+ Add</Text>
                  </TouchableOpacity>
                </View>
                {catPhotos.length > 0 && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.thumbScroll}>
                    {catPhotos.map((p, idx) => {
                      const globalIdx = photos.findIndex(ph => ph === p);
                      return (
                        <View key={idx} style={s.thumb}>
                          <Image source={{ uri: p.uri }} style={s.thumbImg} resizeMode="cover" />
                          <TouchableOpacity style={s.thumbRemove} onPress={() => removePhoto(globalIdx)}>
                            <Text style={s.thumbRemoveTxt}>✕</Text>
                          </TouchableOpacity>
                        </View>
                      );
                    })}
                  </ScrollView>
                )}
              </View>
            );
          })}

          {/* Requirements note */}
          <View style={s.requireNote}>
            <Text style={s.requireTitle}>📋 Requirements</Text>
            <Text style={s.requireItem}>· Minimum 5 documents, maximum 10</Text>
            <Text style={s.requireItem}>· Photos must be clear and readable</Text>
            <Text style={s.requireItem}>· Documents must be valid and not expired</Text>
            <Text style={s.requireItem}>· Fake documents will result in a permanent ban</Text>
          </View>

          {/* Submit */}
          <TouchableOpacity
            style={[s.submitBtn, !canSubmit && s.submitBtnDisabled]}
            onPress={handleSubmit}
            disabled={!canSubmit || uploading}
            activeOpacity={0.85}
          >
            <Text style={s.submitTxt}>
              {totalPhotos < 5
                ? `Add ${5 - totalPhotos} more to submit`
                : '🚀 Submit for Verification'}
            </Text>
          </TouchableOpacity>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:          { flex: 1, backgroundColor: '#080a09' },
  header:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)' },
  backBtn:       { width: 38, height: 38, borderRadius: 19, backgroundColor: '#1d221d', alignItems: 'center', justifyContent: 'center' },
  backTxt:       { color: '#eef2ee', fontSize: 18 },
  headerTitle:   { color: '#eef2ee', fontSize: 17, fontWeight: '600' },
  scroll:        { paddingHorizontal: 16, paddingTop: 8 },

  // Overlay
  overlay:       { ...StyleSheet.absoluteFillObject, zIndex: 100, backgroundColor: 'rgba(8,10,9,0.93)', alignItems: 'center', justifyContent: 'center' },
  overlayCard:   { backgroundColor: '#0f1210', borderRadius: 20, padding: 32, alignItems: 'center', width: '80%', borderWidth: 1, borderColor: 'rgba(114,232,92,0.2)', gap: 14 },
  overlayStep:   { color: '#eef2ee', fontSize: 14, textAlign: 'center' },
  progTrack:     { width: '100%', height: 4, backgroundColor: '#2e382e', borderRadius: 2, overflow: 'hidden' },
  progFill:      { height: '100%', backgroundColor: '#72e85c', borderRadius: 2 },
  progPct:       { color: '#72e85c', fontSize: 13, fontWeight: '700' },

  // Hero
  hero:          { paddingVertical: 20, alignItems: 'center' },
  heroBadge:     { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  blueTick:      { width: 28, height: 28, borderRadius: 14, backgroundColor: '#1877f2', alignItems: 'center', justifyContent: 'center' },
  blueTickTxt:   { color: '#fff', fontSize: 14, fontWeight: '800' },
  heroTitle:     { color: '#eef2ee', fontSize: 24, fontWeight: '700' },
  heroSub:       { color: '#7a8a7a', fontSize: 13, lineHeight: 20, textAlign: 'center', marginBottom: 14 },
  countPill:     { backgroundColor: '#1d221d', borderRadius: 100, paddingHorizontal: 16, paddingVertical: 7, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  countTxt:      { color: '#7a8a7a', fontSize: 12, fontWeight: '600' },
  countTxtGood:  { color: '#72e85c' },

  // Category section
  catSection:    { backgroundColor: '#0f1210', borderRadius: 16, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  catHeader:     { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  catIcon:       { fontSize: 22 },
  catLabel:      { color: '#eef2ee', fontSize: 14, fontWeight: '600', marginBottom: 2 },
  catDesc:       { color: '#7a8a7a', fontSize: 11, lineHeight: 15 },
  addBtn:        { backgroundColor: 'rgba(114,232,92,0.10)', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: 'rgba(114,232,92,0.25)' },
  addBtnDisabled:{ opacity: 0.35 },
  addBtnTxt:     { color: '#72e85c', fontSize: 12, fontWeight: '700' },
  thumbScroll:   { marginTop: 4 },
  thumb:         { width: 72, height: 72, borderRadius: 10, marginRight: 8, overflow: 'hidden', position: 'relative' },
  thumbImg:      { width: 72, height: 72 },
  thumbRemove:   { position: 'absolute', top: 3, right: 3, width: 18, height: 18, borderRadius: 9, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', justifyContent: 'center' },
  thumbRemoveTxt:{ color: '#fff', fontSize: 8, fontWeight: '800' },

  // Requirements
  requireNote:   { backgroundColor: 'rgba(200,168,74,0.07)', borderRadius: 14, padding: 14, marginBottom: 16, borderWidth: 1, borderColor: 'rgba(200,168,74,0.2)', gap: 5 },
  requireTitle:  { color: '#c8a84a', fontSize: 13, fontWeight: '600', marginBottom: 4 },
  requireItem:   { color: '#7a8a7a', fontSize: 12, lineHeight: 18 },

  // Submit
  submitBtn:         { backgroundColor: '#1877f2', borderRadius: 16, paddingVertical: 17, alignItems: 'center', marginBottom: 8 },
  submitBtnDisabled: { backgroundColor: '#2e382e' },
  submitTxt:         { color: '#fff', fontSize: 16, fontWeight: '800' },
});
