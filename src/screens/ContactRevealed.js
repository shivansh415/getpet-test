import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, SafeAreaView, StatusBar,
  ActivityIndicator, Linking,
} from 'react-native';
import { supabase } from '../lib/supabase';

export default function ContactRevealed({ listing, navigate, user }) {
  const [metInPerson, setMetInPerson] = useState(false);
  const [contact,     setContact]     = useState(null); // { phone, city, lat, lng }
  const [loading,     setLoading]     = useState(true);
  const [loadError,   setLoadError]   = useState(null);
  const pet = listing || {};

  const breederId = pet.breeders?.id || pet.breeder_id || pet.breederId;

  useEffect(() => {
    if (!user?.id || !breederId) {
      setLoading(false);
      setLoadError('Contact unavailable');
      return;
    }

    (async () => {
      try {
        // Phone + exact location come from the unlock-gated edge function only.
        const { data, error } = await supabase.functions.invoke('get-breeder-location', {
          body: { breeder_id: breederId },
        });

        if (error) throw new Error(error.message);
        if (data?.error) throw new Error(data.error);

        setContact({
          phone: data.phone || null,
          city:  data.city || null,
          lat:   data.exact_lat,
          lng:   data.exact_lng,
        });
      } catch (err) {
        setLoadError(err.message || 'Could not load contact details');
      } finally {
        setLoading(false);
      }
    })();
  }, [user?.id, breederId]);

  const phone      = contact?.phone || null;
  const phoneClean = phone ? phone.replace(/\D/g, '') : null;
  const location   = (contact?.lat != null && contact?.lng != null) ? { lat: contact.lat, lng: contact.lng } : null;

  const openMaps = () => {
    if (!location) return;
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${location.lat},${location.lng}`);
  };

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#080a09" />

      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigate('home')}>
          <Text style={s.backTxt}>←</Text>
        </TouchableOpacity>
        <Text style={s.headerTitle}>Contact Unlocked</Text>
        <View style={{ width: 38 }} />
      </View>

      <View style={s.container}>

        {/* Success badge */}
        <View style={s.successBadge}>
          <Text style={{ fontSize: 40 }}>🔓</Text>
        </View>
        <Text style={s.successTitle}>Contact Revealed!</Text>
        <Text style={s.successSub}>
          You can now contact <Text style={{ color: '#72e85c', fontWeight: '600' }}>{pet.breederName || pet.breeders?.name}</Text> directly
        </Text>

        {/* Pet summary */}
        <View style={s.petSummary}>
          <Text style={{ fontSize: 32 }}>{pet.type === 'cat' ? '🐈' : '🐕'}</Text>
          <View style={{ flex: 1 }}>
            <Text style={s.petSummaryName}>{pet.name} · {pet.breed}</Text>
            <Text style={s.petSummaryCity}>📍 {contact?.city || pet.breeders?.city || pet.city || ''}</Text>
          </View>
        </View>

        {/* Contact cards */}
        <View style={s.contactCard}>
          <View style={s.contactRow}>
            <View style={s.contactIcon}><Text style={{ fontSize: 20 }}>📞</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={s.contactLabel}>Phone</Text>
              <Text style={s.contactValue}>
                {loading ? 'Loading…' : (phone || 'Not provided')}
              </Text>
            </View>
            <TouchableOpacity
              style={[s.contactBtn, !phoneClean && { opacity: 0.4 }]}
              disabled={!phoneClean}
              onPress={() => Linking.openURL(`tel:${phoneClean}`)}
            >
              <Text style={s.contactBtnTxt}>Call</Text>
            </TouchableOpacity>
          </View>
          <View style={s.contactDivider} />
          <View style={s.contactRow}>
            <View style={s.contactIcon}><Text style={{ fontSize: 20 }}>💬</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={s.contactLabel}>WhatsApp</Text>
              <Text style={s.contactValue}>
                {loading ? 'Loading…' : (phone || 'Not provided')}
              </Text>
            </View>
            <TouchableOpacity
              style={[s.contactBtn, s.whatsappBtn, !phoneClean && { opacity: 0.4 }]}
              disabled={!phoneClean}
              onPress={() => {
                Linking.openURL(`https://wa.me/${phoneClean}?text=Hi%2C%20I%20found%20your%20listing%20on%20GetPet%20for%20${encodeURIComponent(pet.name || 'your pet')}%20and%20I%27m%20interested!`);
              }}
            >
              <Text style={s.contactBtnTxt}>Chat</Text>
            </TouchableOpacity>
          </View>
        </View>

        {!loading && !phone && (
          <Text style={s.noPhoneHint}>
            This breeder hasn't added a phone number yet. Message them in the app below.
          </Text>
        )}

        {(pet.breeders?.user_id || pet.breeder_user_id) && (
          <TouchableOpacity
            style={s.messageBtn}
            onPress={() => navigate('chat', {
              otherUserId: pet.breeders?.user_id || pet.breeder_user_id,
              otherName:   pet.breeders?.name || pet.breederName || 'Breeder',
              listingId:   pet.id,
            })}
            activeOpacity={0.85}
          >
            <Text style={s.messageBtnTxt}>💬  Message in the app</Text>
          </TouchableOpacity>
        )}

        {/* Map unlocked */}
        <View style={s.mapCard}>
          <View style={s.mapHeader}>
            <Text style={s.mapTitle}>📍 Exact Location</Text>
            <TouchableOpacity
              style={[s.mapsBtn, !location && { opacity: 0.4 }]}
              onPress={openMaps}
              disabled={!location}
            >
              <Text style={s.mapsBtnTxt}>Open in Maps →</Text>
            </TouchableOpacity>
          </View>
          <View style={s.mapPlaceholder}>
            {loading ? (
              <>
                <ActivityIndicator color="#72e85c" size="small" />
                <Text style={{ color: '#7a8a7a', fontSize: 11, marginTop: 8 }}>Loading exact location...</Text>
              </>
            ) : location ? (
              <>
                <Text style={{ color: '#72e85c', fontSize: 13 }}>
                  📍 {location.lat}, {location.lng}
                </Text>
                <Text style={{ color: '#7a8a7a', fontSize: 11, marginTop: 4 }}>Tap "Open in Maps" to get directions</Text>
              </>
            ) : (
              <Text style={{ color: '#7a8a7a', fontSize: 12 }}>{loadError || 'This breeder hasn\'t set an exact location yet'}</Text>
            )}
          </View>
        </View>

        {/* Safety tips */}
        <View style={s.safetyCard}>
          <Text style={s.safetyTitle}>🛡️ Safe Meeting Tips</Text>
          {[
            'Meet in a public place first before visiting home',
            'Video call the breeder to see the puppy live',
            'Verify vaccination records and KCI papers',
            'Never transfer money before meeting in person',
          ].map((tip, i) => (
            <Text key={i} style={s.safetyTip}>· {tip}</Text>
          ))}
        </View>

        {/* Met in person button */}
        <TouchableOpacity
          style={[s.metBtn, metInPerson && s.metBtnDone]}
          onPress={() => setMetInPerson(!metInPerson)}
        >
          <Text style={[s.metTxt, metInPerson && s.metTxtDone]}>
            {metInPerson ? '✓ Met in person & confirmed legit!' : '🤝 Met in person & it was legit'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigate('home')}>
          <Text style={s.backHome}>← Back to Home</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:          { flex: 1, backgroundColor: '#080a09' },
  header:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)' },
  backBtn:       { width: 38, height: 38, borderRadius: 19, backgroundColor: '#1d221d', alignItems: 'center', justifyContent: 'center' },
  backTxt:       { color: '#eef2ee', fontSize: 18 },
  headerTitle:   { color: '#eef2ee', fontSize: 17, fontWeight: '600' },
  container:     { flex: 1, paddingHorizontal: 16, paddingTop: 24, alignItems: 'center' },
  successBadge:  { width: 80, height: 80, borderRadius: 24, backgroundColor: 'rgba(114,232,92,0.12)', borderWidth: 1.5, borderColor: 'rgba(114,232,92,0.35)', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  successTitle:  { color: '#eef2ee', fontSize: 22, fontWeight: '700', marginBottom: 6 },
  successSub:    { color: '#7a8a7a', fontSize: 14, textAlign: 'center', marginBottom: 20 },
  petSummary:    { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#0f1210', borderRadius: 14, padding: 14, width: '100%', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', marginBottom: 14 },
  petSummaryName:{ color: '#eef2ee', fontSize: 15, fontWeight: '600' },
  petSummaryCity:{ color: '#7a8a7a', fontSize: 12, marginTop: 3 },
  contactCard:   { width: '100%', backgroundColor: '#0f1210', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', overflow: 'hidden', marginBottom: 14 },
  contactRow:    { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  contactIcon:   { width: 42, height: 42, borderRadius: 12, backgroundColor: '#1d221d', alignItems: 'center', justifyContent: 'center' },
  contactLabel:  { color: '#7a8a7a', fontSize: 11, marginBottom: 2 },
  contactValue:  { color: '#eef2ee', fontSize: 15, fontWeight: '600' },
  contactBtn:    { backgroundColor: '#72e85c', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
  whatsappBtn:   { backgroundColor: '#25d366' },
  contactBtnTxt: { color: '#080a09', fontSize: 13, fontWeight: '700' },
  contactDivider:{ height: 1, backgroundColor: 'rgba(255,255,255,0.06)', marginHorizontal: 16 },
  noPhoneHint:   { color: '#7a8a7a', fontSize: 12, lineHeight: 18, marginBottom: 14, paddingHorizontal: 4 },
  messageBtn:    { width: '100%', backgroundColor: '#1d221d', borderRadius: 14, paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(114,232,92,0.3)', marginBottom: 14 },
  messageBtnTxt: { color: '#72e85c', fontSize: 14, fontWeight: '700' },
  mapCard:       { width: '100%', backgroundColor: '#0f1210', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', padding: 14, marginBottom: 14 },
  mapHeader:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  mapTitle:      { color: '#eef2ee', fontSize: 14, fontWeight: '600' },
  mapsBtn:       { backgroundColor: 'rgba(114,232,92,0.12)', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: 'rgba(114,232,92,0.25)' },
  mapsBtnTxt:    { color: '#72e85c', fontSize: 12, fontWeight: '600' },
  mapPlaceholder:{ backgroundColor: '#161a16', borderRadius: 10, padding: 14, alignItems: 'center' },
  safetyCard:    { width: '100%', backgroundColor: 'rgba(200,168,74,0.06)', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: 'rgba(200,168,74,0.15)', marginBottom: 16, gap: 6 },
  safetyTitle:   { color: '#c8a84a', fontSize: 13, fontWeight: '600', marginBottom: 4 },
  safetyTip:     { color: '#7a8a7a', fontSize: 12, lineHeight: 18 },
  metBtn:        { width: '100%', backgroundColor: '#1d221d', borderRadius: 14, padding: 16, alignItems: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.1)', marginBottom: 16 },
  metBtnDone:    { backgroundColor: 'rgba(114,232,92,0.10)', borderColor: '#72e85c' },
  metTxt:        { color: '#7a8a7a', fontSize: 14, fontWeight: '600' },
  metTxtDone:    { color: '#72e85c' },
  backHome:      { color: '#7a8a7a', fontSize: 14, marginBottom: 32 },
});
