import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, SafeAreaView, StatusBar, TextInput,
  Image, ActivityIndicator, Alert, KeyboardAvoidingView, Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../lib/supabase';
import { track } from '../lib/analytics';
import { uploadImage, uploadFile } from '../lib/upload';

const isRemote = (u) => typeof u === 'string' && u.startsWith('http');

// Convert stored YYYY-MM-DD back to DD/MM/YYYY for the edit form
function dobToDisplay(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return (y && m && d) ? `${d}/${m}/${y}` : '';
}

const BREEDS_DOG = [
  'Golden Retriever', 'Labrador', 'French Bulldog', 'German Shepherd',
  'Shih Tzu', 'Pug', 'Beagle', 'Rottweiler', 'Husky', 'Poodle',
  'Doberman', 'Great Dane', 'Boxer', 'Dachshund', 'Maltese',
];

const BREEDS_CAT = [
  'Persian Cat', 'Maine Coon', 'Ragdoll', 'Siamese', 'Bengal',
  'British Shorthair', 'Scottish Fold', 'Russian Blue', 'Himalayan',
];

export default function AddListingScreen({ navigate, user, onPublished, listing }) {
  const isEdit = !!listing?.id;

  // Form fields
  const [petType,   setPetType]   = useState(listing?.type || 'dog');
  const [name,      setName]      = useState(listing?.name || '');
  const [breed,     setBreed]     = useState(listing?.breed || '');
  const [gender,    setGender]    = useState(listing?.gender || 'Male');
  const [dob,       setDob]       = useState(dobToDisplay(listing?.dob));
  const [price,     setPrice]     = useState(listing?.price ? String(listing.price) : '');
  const [desc,      setDesc]      = useState(listing?.description || '');
  const [photos,    setPhotos]    = useState(listing?.photos || []);  // mix of remote URLs + local URIs
  const [video,     setVideo]     = useState(listing?.video_url || null);        // url or local uri
  const [healthCert,setHealthCert]= useState(listing?.health_cert_url || null);  // url or local uri
  const [showBreeds,setShowBreeds]= useState(false);

  // Upload state
  const [uploading, setUploading] = useState(false);
  const [uploadStep,setUploadStep]= useState('');
  const [progress,  setProgress]  = useState(0);

  const breeds = petType === 'dog' ? BREEDS_DOG : BREEDS_CAT;

  // If a breed from the other species was set, clear it when the type list changes.
  useEffect(() => {
    if (breed && !breeds.includes(breed)) setBreed('');
  }, [petType]);

  // ── Pick photos from gallery ──
  const pickPhotos = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please allow access to your photo library.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      quality: 1,
      selectionLimit: 10,
    });

    if (!result.canceled && result.assets.length > 0) {
      const newPhotos = result.assets.map(a => a.uri);
      setPhotos(prev => {
        const combined = [...prev, ...newPhotos];
        return combined.slice(0, 10); // max 10
      });
    }
  };

  // ── Remove a photo ──
  const removePhoto = (idx) => {
    setPhotos(prev => prev.filter((_, i) => i !== idx));
  };

  // ── Pick an optional short video ──
  const pickVideo = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') { Alert.alert('Permission needed', 'Please allow access to your library.'); return; }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Videos,
      quality: 0.7,
      videoMaxDuration: 60,
    });
    if (!result.canceled && result.assets.length > 0) {
      const asset = result.assets[0];
      if (asset.fileSize && asset.fileSize > 50 * 1024 * 1024) {
        Alert.alert('Video too large', 'Please choose a video under 50 MB (about 30–60 seconds).');
        return;
      }
      setVideo(asset.uri);
    }
  };

  // ── Pick an optional health certificate (photo of the document) ──
  const pickHealthCert = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') { Alert.alert('Permission needed', 'Please allow access to your library.'); return; }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 1,
    });
    if (!result.canceled && result.assets.length > 0) setHealthCert(result.assets[0].uri);
  };

  // ── Validate form ──
  const validate = () => {
    if (photos.length < 1) { Alert.alert('Add photos', 'Please add at least 1 photo.'); return false; }
    if (!name.trim())       { Alert.alert('Pet name', 'Please enter the pet\'s name.'); return false; }
    if (!breed)             { Alert.alert('Breed', 'Please select a breed.'); return false; }
    if (!dob.trim())        { Alert.alert('Date of birth', 'Please enter date of birth (DD/MM/YYYY).'); return false; }
    if (!price.trim())      { Alert.alert('Price', 'Please enter the price.'); return false; }
    if (!desc.trim())       { Alert.alert('Description', 'Please add a description.'); return false; }
    return true;
  };

  // ── Submit listing ──
  const handleSubmit = async () => {
    if (!validate()) return;

    // Buyers who pay to unlock this breeder need a real phone + city to reach.
    if (!user?.phone || !user?.city) {
      Alert.alert(
        'Complete your breeder profile',
        'Add your phone number and city so buyers who unlock your contact can actually reach you.',
        [
          { text: 'Not now', style: 'cancel' },
          { text: 'Add details', onPress: () => navigate('editProfile') },
        ],
      );
      return;
    }

    setUploading(true);
    setProgress(0);

    try {
      // Upload only newly-added local media; keep already-hosted URLs as-is.
      setUploadStep('Uploading photos...');
      const photoUrls = [];
      for (let i = 0; i < photos.length; i++) {
        if (isRemote(photos[i])) { photoUrls.push(photos[i]); }
        else {
          setUploadStep(`Uploading photo ${i + 1} of ${photos.length}...`);
          photoUrls.push(await uploadImage({ uri: photos[i], bucket: 'listing-photos', userId: user.id, prefix: 'listing' }));
        }
        setProgress(Math.round(((i + 1) / photos.length) * 60));
      }

      let videoUrl = null;
      if (video) {
        if (isRemote(video)) videoUrl = video;
        else { setUploadStep('Uploading video...'); videoUrl = await uploadFile({ uri: video, bucket: 'listing-photos', userId: user.id, prefix: 'video', contentType: 'video/mp4', ext: 'mp4' }); }
        setProgress(75);
      }

      let certUrl = null;
      if (healthCert) {
        if (isRemote(healthCert)) certUrl = healthCert;
        else { setUploadStep('Uploading health certificate...'); certUrl = await uploadImage({ uri: healthCert, bucket: 'listing-photos', userId: user.id, prefix: 'cert' }); }
        setProgress(82);
      }

      setUploadStep('Saving listing...');
      setProgress(88);

      // Parse DOB from DD/MM/YYYY to YYYY-MM-DD
      const dobParts = dob.trim().split('/');
      const dobFormatted = dobParts.length === 3
        ? `${dobParts[2]}-${dobParts[1].padStart(2,'0')}-${dobParts[0].padStart(2,'0')}`
        : dob;

      const fields = {
        name:            name.trim(),
        breed:           breed,
        type:            petType,
        gender:          gender,
        dob:             dobFormatted,
        price:           parseInt(price.replace(/[^0-9]/g, ''), 10),
        description:     desc.trim(),
        photos:          photoUrls,
        video_url:       videoUrl,
        health_cert_url: certUrl,
      };

      if (isEdit) {
        const { error } = await supabase.from('listings').update(fields).eq('id', listing.id);
        if (error) throw error;
        track('listing_edited', { listing_id: listing.id });
      } else {
        // Find or create the breeder record for this user.
        const { data: breederData } = await supabase
          .from('breeders').select('id').eq('user_id', user?.id).maybeSingle();
        let breederId = breederData?.id;
        if (!breederId) {
          const { data: newBreeder, error: newBreederErr } = await supabase
            .from('breeders')
            .insert({ user_id: user?.id, name: user?.name || 'Breeder', verified: false, city: user?.city || null, member_since: new Date().getFullYear() })
            .select('id').single();
          if (newBreederErr) throw newBreederErr;
          breederId = newBreeder.id;
        }
        const { error } = await supabase.from('listings').insert({ ...fields, breeder_id: breederId, status: 'available', is_new: true });
        if (error) throw error;
        track('listing_created', { breed, type: petType, price: fields.price || 0 });
      }

      setProgress(100);
      setUploading(false);

      Alert.alert(
        isEdit ? '✓ Listing Updated' : '🎉 Listing Published!',
        isEdit ? `${name} has been updated.` : `${name} is now live on GetPet. Buyers can find and unlock your contact.`,
        [{ text: 'View Dashboard', onPress: () => { onPublished?.(); navigate('home'); } }]
      );

    } catch (err) {
      setUploading(false);
      Alert.alert(isEdit ? 'Update failed' : 'Upload failed', err.message || 'Something went wrong. Please try again.');
    }
  };

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#080a09" />

      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigate('home')}>
          <Text style={s.backTxt}>←</Text>
        </TouchableOpacity>
        <Text style={s.headerTitle}>{isEdit ? 'Edit Listing' : 'Add New Listing'}</Text>
        <View style={{ width: 38 }} />
      </View>

      {/* Upload overlay */}
      {uploading && (
        <View style={s.uploadOverlay}>
          <View style={s.uploadCard}>
            <ActivityIndicator color="#72e85c" size="large" />
            <Text style={s.uploadStep}>{uploadStep}</Text>
            <View style={s.progressTrack}>
              <View style={[s.progressFill, { width: `${progress}%` }]} />
            </View>
            <Text style={s.progressPct}>{progress}%</Text>
          </View>
        </View>
      )}

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>

          {/* Pet type toggle */}
          <View style={s.section}>
            <Text style={s.label}>Pet Type</Text>
            <View style={s.typeRow}>
              <TouchableOpacity
                style={[s.typeBtn, petType === 'dog' && s.typeBtnActive]}
                onPress={() => { setPetType('dog'); setBreed(''); }}
              >
                <Text style={s.typeEmoji}>🐕</Text>
                <Text style={[s.typeTxt, petType === 'dog' && s.typeTxtActive]}>Dog</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.typeBtn, petType === 'cat' && s.typeBtnActive]}
                onPress={() => { setPetType('cat'); setBreed(''); }}
              >
                <Text style={s.typeEmoji}>🐈</Text>
                <Text style={[s.typeTxt, petType === 'cat' && s.typeTxtActive]}>Cat</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Photos */}
          <View style={s.section}>
            <Text style={s.label}>Photos <Text style={s.labelNote}>(min 1, max 10)</Text></Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.photoRow}>
              {/* Add photo button */}
              <TouchableOpacity style={s.addPhotoBtn} onPress={pickPhotos}>
                <Text style={s.addPhotoIcon}>📷</Text>
                <Text style={s.addPhotoTxt}>Add{'\n'}Photos</Text>
                <Text style={s.addPhotoCnt}>{photos.length}/10</Text>
              </TouchableOpacity>
              {/* Photo thumbnails */}
              {photos.map((uri, idx) => (
                <View key={idx} style={s.photoThumb}>
                  <Image source={{ uri }} style={s.photoImg} resizeMode="cover" />
                  <TouchableOpacity style={s.photoRemove} onPress={() => removePhoto(idx)}>
                    <Text style={s.photoRemoveTxt}>✕</Text>
                  </TouchableOpacity>
                  {idx === 0 && (
                    <View style={s.photoCoverBadge}>
                      <Text style={s.photoCoverTxt}>Cover</Text>
                    </View>
                  )}
                </View>
              ))}
            </ScrollView>
          </View>

          {/* Optional video */}
          <View style={s.section}>
            <Text style={s.label}>Video <Text style={s.labelNote}>(optional, under 60s)</Text></Text>
            {video ? (
              <View style={s.mediaRow}>
                <Text style={s.mediaOk}>🎬 Video attached</Text>
                <TouchableOpacity onPress={() => setVideo(null)}><Text style={s.mediaRemove}>Remove</Text></TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity style={s.mediaBtn} onPress={pickVideo}>
                <Text style={s.mediaBtnTxt}>🎬  Add a short video</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Optional health certificate */}
          <View style={s.section}>
            <Text style={s.label}>Health Certificate <Text style={s.labelNote}>(optional, builds trust)</Text></Text>
            {healthCert ? (
              <View style={s.mediaRow}>
                <Text style={s.mediaOk}>📄 Certificate attached</Text>
                <TouchableOpacity onPress={() => setHealthCert(null)}><Text style={s.mediaRemove}>Remove</Text></TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity style={s.mediaBtn} onPress={pickHealthCert}>
                <Text style={s.mediaBtnTxt}>📄  Add a photo of the health certificate</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Pet name */}
          <View style={s.section}>
            <Text style={s.label}>Pet Name</Text>
            <TextInput
              style={s.input}
              placeholder="e.g. Max, Luna, Bruno..."
              placeholderTextColor="#7a8a7a"
              value={name}
              onChangeText={setName}
              maxLength={30}
            />
          </View>

          {/* Breed */}
          <View style={s.section}>
            <Text style={s.label}>Breed</Text>
            <TouchableOpacity
              style={[s.input, s.inputRow]}
              onPress={() => setShowBreeds(!showBreeds)}
            >
              <Text style={breed ? s.inputText : s.inputPlaceholder}>
                {breed || 'Select breed...'}
              </Text>
              <Text style={{ color: '#7a8a7a' }}>{showBreeds ? '▲' : '▼'}</Text>
            </TouchableOpacity>
            {showBreeds && (
              <View style={s.breedList}>
                {breeds.map(b => (
                  <TouchableOpacity
                    key={b}
                    style={[s.breedItem, breed === b && s.breedItemActive]}
                    onPress={() => { setBreed(b); setShowBreeds(false); }}
                  >
                    <Text style={[s.breedItemTxt, breed === b && s.breedItemTxtActive]}>{b}</Text>
                    {breed === b && <Text style={{ color: '#72e85c' }}>✓</Text>}
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          {/* Gender */}
          <View style={s.section}>
            <Text style={s.label}>Gender</Text>
            <View style={s.typeRow}>
              <TouchableOpacity
                style={[s.typeBtn, gender === 'Male' && s.typeBtnActive]}
                onPress={() => setGender('Male')}
              >
                <Text style={s.typeEmoji}>♂️</Text>
                <Text style={[s.typeTxt, gender === 'Male' && s.typeTxtActive]}>Male</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.typeBtn, gender === 'Female' && s.typeBtnActive]}
                onPress={() => setGender('Female')}
              >
                <Text style={s.typeEmoji}>♀️</Text>
                <Text style={[s.typeTxt, gender === 'Female' && s.typeTxtActive]}>Female</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Date of Birth */}
          <View style={s.section}>
            <Text style={s.label}>Date of Birth</Text>
            <TextInput
              style={s.input}
              placeholder="DD/MM/YYYY  e.g. 14/04/2026"
              placeholderTextColor="#7a8a7a"
              value={dob}
              onChangeText={setDob}
              keyboardType="numbers-and-punctuation"
              maxLength={10}
            />
          </View>

          {/* Price */}
          <View style={s.section}>
            <Text style={s.label}>Price (₹)</Text>
            <View style={s.priceWrap}>
              <Text style={s.priceSymbol}>₹</Text>
              <TextInput
                style={[s.input, s.priceInput]}
                placeholder="e.g. 35000"
                placeholderTextColor="#7a8a7a"
                value={price}
                onChangeText={setPrice}
                keyboardType="number-pad"
                maxLength={7}
              />
            </View>
          </View>

          {/* Description */}
          <View style={s.section}>
            <Text style={s.label}>Description</Text>
            <TextInput
              style={[s.input, s.textArea]}
              placeholder="Describe the pet — temperament, health, parents, registration, what's included..."
              placeholderTextColor="#7a8a7a"
              value={desc}
              onChangeText={setDesc}
              multiline
              maxLength={500}
              textAlignVertical="top"
            />
            <Text style={s.charCount}>{desc.length}/500</Text>
          </View>

          {/* Tips */}
          <View style={s.tipsCard}>
            <Text style={s.tipsTitle}>💡 Tips for more unlocks</Text>
            <Text style={s.tipItem}>· Add at least 5 clear photos</Text>
            <Text style={s.tipItem}>· Mention KCI/TICA registration if applicable</Text>
            <Text style={s.tipItem}>· Include vaccination and health details</Text>
            <Text style={s.tipItem}>· Mention both parents' details</Text>
          </View>

          {/* Submit */}
          <TouchableOpacity
            style={[s.submitBtn, (uploading || photos.length === 0) && s.submitBtnDisabled]}
            onPress={handleSubmit}
            disabled={uploading}
            activeOpacity={0.85}
          >
            <Text style={s.submitTxt}>
              {uploading ? (isEdit ? 'Saving...' : 'Publishing...') : (isEdit ? '✓ Save Changes' : '🚀 Publish Listing')}
            </Text>
          </TouchableOpacity>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:            { flex: 1, backgroundColor: '#080a09' },
  header:          { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)' },
  backBtn:         { width: 38, height: 38, borderRadius: 19, backgroundColor: '#1d221d', alignItems: 'center', justifyContent: 'center' },
  backTxt:         { color: '#eef2ee', fontSize: 18 },
  headerTitle:     { color: '#eef2ee', fontSize: 17, fontWeight: '600' },
  scroll:          { paddingBottom: 20 },
  section:         { paddingHorizontal: 16, paddingTop: 20 },
  label:           { color: '#eef2ee', fontSize: 14, fontWeight: '600', marginBottom: 10 },
  labelNote:       { color: '#7a8a7a', fontSize: 12, fontWeight: '400' },
  mediaBtn:        { backgroundColor: '#0f1210', borderRadius: 14, borderWidth: 1.5, borderColor: 'rgba(114,232,92,0.25)', borderStyle: 'dashed', paddingVertical: 16, alignItems: 'center' },
  mediaBtnTxt:     { color: '#72e85c', fontSize: 14, fontWeight: '600' },
  mediaRow:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#0f1210', borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)', paddingHorizontal: 16, paddingVertical: 14 },
  mediaOk:         { color: '#eef2ee', fontSize: 14, fontWeight: '600' },
  mediaRemove:     { color: '#e24b4b', fontSize: 13, fontWeight: '600' },

  // Upload overlay
  uploadOverlay:   { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(8,10,9,0.92)', zIndex: 100, alignItems: 'center', justifyContent: 'center' },
  uploadCard:      { backgroundColor: '#0f1210', borderRadius: 20, padding: 32, alignItems: 'center', width: '80%', borderWidth: 1, borderColor: 'rgba(114,232,92,0.2)', gap: 14 },
  uploadStep:      { color: '#eef2ee', fontSize: 14, textAlign: 'center' },
  progressTrack:   { width: '100%', height: 4, backgroundColor: '#2e382e', borderRadius: 2, overflow: 'hidden' },
  progressFill:    { height: '100%', backgroundColor: '#72e85c', borderRadius: 2 },
  progressPct:     { color: '#72e85c', fontSize: 13, fontWeight: '700' },

  // Pet type
  typeRow:         { flexDirection: 'row', gap: 10 },
  typeBtn:         { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#0f1210', borderRadius: 14, paddingVertical: 14, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.07)' },
  typeBtnActive:   { borderColor: '#72e85c', backgroundColor: 'rgba(114,232,92,0.06)' },
  typeEmoji:       { fontSize: 20 },
  typeTxt:         { color: '#7a8a7a', fontSize: 15, fontWeight: '600' },
  typeTxtActive:   { color: '#72e85c' },

  // Photos
  photoRow:        { flexDirection: 'row', gap: 10, paddingVertical: 4 },
  addPhotoBtn:     { width: 90, height: 90, borderRadius: 14, backgroundColor: '#0f1210', borderWidth: 1.5, borderColor: 'rgba(114,232,92,0.3)', borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 3 },
  addPhotoIcon:    { fontSize: 22 },
  addPhotoTxt:     { color: '#72e85c', fontSize: 10, fontWeight: '600', textAlign: 'center' },
  addPhotoCnt:     { color: '#7a8a7a', fontSize: 9 },
  photoThumb:      { width: 90, height: 90, borderRadius: 14, overflow: 'hidden', position: 'relative' },
  photoImg:        { width: 90, height: 90 },
  photoRemove:     { position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', justifyContent: 'center' },
  photoRemoveTxt:  { color: '#eef2ee', fontSize: 10, fontWeight: '700' },
  photoCoverBadge: { position: 'absolute', bottom: 4, left: 4, backgroundColor: '#72e85c', borderRadius: 4, paddingHorizontal: 5, paddingVertical: 2 },
  photoCoverTxt:   { color: '#080a09', fontSize: 8, fontWeight: '800' },

  // Input
  input:           { backgroundColor: '#0f1210', borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)', paddingHorizontal: 16, paddingVertical: 14, color: '#eef2ee', fontSize: 15 },
  inputRow:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  inputText:       { color: '#eef2ee', fontSize: 15 },
  inputPlaceholder:{ color: '#7a8a7a', fontSize: 15 },
  textArea:        { minHeight: 110, paddingTop: 14 },
  charCount:       { color: '#7a8a7a', fontSize: 11, textAlign: 'right', marginTop: 6 },

  // Breed dropdown
  breedList:       { backgroundColor: '#0f1210', borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)', marginTop: 6, overflow: 'hidden' },
  breedItem:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  breedItemActive: { backgroundColor: 'rgba(114,232,92,0.06)' },
  breedItemTxt:    { color: '#7a8a7a', fontSize: 14 },
  breedItemTxtActive: { color: '#eef2ee', fontWeight: '600' },

  // Price
  priceWrap:       { flexDirection: 'row', alignItems: 'center', gap: 0 },
  priceSymbol:     { color: '#72e85c', fontSize: 20, fontWeight: '700', backgroundColor: '#0f1210', paddingLeft: 16, paddingVertical: 14, borderWidth: 1, borderRightWidth: 0, borderColor: 'rgba(255,255,255,0.10)', borderTopLeftRadius: 14, borderBottomLeftRadius: 14 },
  priceInput:      { flex: 1, borderTopLeftRadius: 0, borderBottomLeftRadius: 0 },

  // Tips
  tipsCard:        { marginHorizontal: 16, marginTop: 20, backgroundColor: 'rgba(114,232,92,0.05)', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: 'rgba(114,232,92,0.15)', gap: 6 },
  tipsTitle:       { color: '#eef2ee', fontSize: 13, fontWeight: '600', marginBottom: 4 },
  tipItem:         { color: '#7a8a7a', fontSize: 12, lineHeight: 18 },

  // Submit
  submitBtn:       { marginHorizontal: 16, marginTop: 24, backgroundColor: '#72e85c', borderRadius: 16, paddingVertical: 17, alignItems: 'center' },
  submitBtnDisabled: { backgroundColor: '#2e382e' },
  submitTxt:       { color: '#080a09', fontSize: 16, fontWeight: '800' },
});