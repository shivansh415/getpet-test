import React, { useState, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, Dimensions, FlatList, SafeAreaView,
  StatusBar, Image,
} from 'react-native';
import { MOCK_REVIEWS } from '../data/mockListings';

const { width } = Dimensions.get('window');

const FALLBACK_PHOTOS = [
  { id: '1', bg: '#1a2e1a' },
  { id: '2', bg: '#1e2a18' },
  { id: '3', bg: '#162414' },
];

function Stars({ rating, size = 12 }) {
  return (
    <View style={{ flexDirection: 'row', gap: 1 }}>
      {[1,2,3,4,5].map(i => (
        <Text key={i} style={{ fontSize: size, color: i <= Math.round(rating) ? '#c8a84a' : '#2e382e' }}>★</Text>
      ))}
    </View>
  );
}

export default function ListingDetail({ listing, navigate }) {
  const [activePhoto, setActivePhoto] = useState(0);
  const [saved,       setSaved]       = useState(false);
  const pet = listing || {};

  // Use real photos if available, else fallback
  const photos = pet.photos?.length > 0
    ? pet.photos.map((url, i) => ({ id: String(i), url }))
    : FALLBACK_PHOTOS;

  const handleScroll = (e) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / width);
    setActivePhoto(idx);
  };

  const breeder   = pet.breeders || {};
  const rating    = pet.rating   || breeder.rating   || 4.8;
  const reviews   = pet.reviews  || breeder.reviews  || 24;
  const memberSince = breeder.member_since || '2021';
  const emoji     = pet.type === 'cat' ? '🐈' : '🐕';

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#080a09" />

      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity style={s.headerBtn} onPress={() => navigate('home')}>
          <Text style={s.headerBtnTxt}>←</Text>
        </TouchableOpacity>
        <Text style={s.headerTitle}>{pet.name}</Text>
        <TouchableOpacity style={s.headerBtn} onPress={() => setSaved(!saved)}>
          <Text style={{ fontSize: 18 }}>{saved ? '❤️' : '🤍'}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>

        {/* Photo Carousel */}
        <View style={{ height: width * 0.75, position: 'relative' }}>
          <FlatList
            data={photos}
            horizontal pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={handleScroll}
            keyExtractor={p => p.id}
            renderItem={({ item }) => (
              item.url ? (
                <Image
                  source={{ uri: item.url }}
                  style={{ width, height: width * 0.75 }}
                  resizeMode="cover"
                />
              ) : (
                <View style={[s.photoSlide, { backgroundColor: item.bg }]}>
                  <Text style={s.photoEmoji}>{emoji}</Text>
                </View>
              )
            )}
          />
          {/* Dots */}
          <View style={s.dots}>
            {photos.map((_, i) => (
              <View key={i} style={[s.dot, i === activePhoto && s.dotActive]} />
            ))}
          </View>
          {pet.is_new && (
            <View style={s.newBadge}><Text style={s.newBadgeTxt}>NEW</Text></View>
          )}
          <View style={s.photoCnt}>
            <Text style={s.photoCntTxt}>{activePhoto + 1} / {photos.length}</Text>
          </View>
        </View>

        {/* Viewing strip */}
        <View style={s.viewStrip}>
          <Text style={{ fontSize: 9, color: '#72e85c' }}>●</Text>
          <Text style={s.viewTxt}>{pet.viewingCount || 12} people viewing right now</Text>
        </View>

        {/* Pet Info */}
        <View style={s.section}>
          <View style={s.nameRow}>
            <Text style={s.petName}>{pet.name}</Text>
            <Text style={s.price}>₹{(pet.price || 0).toLocaleString('en-IN')}</Text>
          </View>
          <Text style={s.breed}>{pet.breed}</Text>
          <View style={s.pills}>
            {[
              `🐾 ${pet.age || pet.dob ? calculateAge(pet.dob) : 'Young'}`,
              `${pet.gender === 'Male' ? '♂' : '♀'} ${pet.gender || 'Unknown'}`,
              `📍 ${breeder.city || pet.city || 'India'}`,
            ].map((p, i) => (
              <View key={i} style={s.pill}><Text style={s.pillTxt}>{p}</Text></View>
            ))}
          </View>
          <View style={s.healthBadge}>
            <Text style={{ fontSize: 14 }}>✅</Text>
            <Text style={s.healthTxt}>Health Certificate & Vaccination Records Available</Text>
          </View>
        </View>

        <View style={s.divider} />

        {/* About */}
        <View style={s.section}>
          <Text style={s.secLabel}>ABOUT {(pet.name || '').toUpperCase()}</Text>
          <Text style={s.aboutTxt}>{pet.description || 'Beautiful pet looking for a loving forever home.'}</Text>
        </View>

        <View style={s.divider} />

        {/* Breeder */}
        <View style={s.section}>
          <Text style={s.secLabel}>BREEDER</Text>
          <TouchableOpacity
            style={s.breederCard}
            onPress={() => navigate('breederProfile', { listing: pet })}
            activeOpacity={0.85}
          >
            <View style={s.breederAvatar}>
              <Text style={{ fontSize: 22 }}>👤</Text>
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={s.breederName}>{breeder.name || pet.breederName || 'Verified Breeder'}</Text>
                {breeder.verified && (
                  <View style={s.blueTick}><Text style={s.blueTickTxt}>✓</Text></View>
                )}
              </View>
              <Stars rating={rating} size={12} />
              <Text style={s.breederMeta}>{rating} · {reviews} reviews · Since {memberSince}</Text>
            </View>
            <Text style={{ color: '#7a8a7a', fontSize: 20 }}>›</Text>
          </TouchableOpacity>
        </View>

        <View style={s.divider} />

        {/* Locked Map */}
        <View style={s.section}>
          <Text style={s.secLabel}>LOCATION</Text>
          <View style={s.mapBox}>
            <View style={s.mapBg}>
              <Text style={s.mapGrid}>{'─ ─ ─ ─ ─ ─\n│     │     │\n─ ─ ─ ─ ─ ─\n│     │     │\n─ ─ ─ ─ ─ ─'}</Text>
            </View>
            <View style={s.mapOverlay}>
              <Text style={{ fontSize: 28 }}>🔒</Text>
              <Text style={s.mapCity}>{breeder.city || 'India'} area</Text>
              <Text style={s.mapSub}>Exact location unlocks after subscribing</Text>
            </View>
          </View>
        </View>

        <View style={s.divider} />

        {/* Safety tip */}
        <View style={s.safetyTip}>
          <Text style={{ fontSize: 15 }}>🛡️</Text>
          <Text style={s.safetyTxt}>Always meet in a public place first and verify health records before any transaction.</Text>
        </View>

        <View style={s.divider} />

        {/* Reviews */}
        <View style={s.section}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <Text style={s.secLabel}>REVIEWS</Text>
            <View style={{ alignItems: 'flex-end', gap: 2 }}>
              <Text style={{ color: '#c8a84a', fontSize: 18, fontWeight: '700' }}>{rating}</Text>
              <Stars rating={rating} size={11} />
            </View>
          </View>
          {MOCK_REVIEWS.map(r => (
            <View key={r.id} style={s.reviewCard}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={s.reviewBuyer}>{r.buyer}</Text>
                <Text style={{ color: '#7a8a7a', fontSize: 11 }}>{r.date}</Text>
              </View>
              <Stars rating={r.rating} size={11} />
              <Text style={s.reviewBody}>{r.body}</Text>
              {r.metInPerson && (
                <View style={s.metBadge}><Text style={s.metTxt}>✓ Met in person & verified legit</Text></View>
              )}
            </View>
          ))}
        </View>

        <View style={{ height: 110 }} />
      </ScrollView>

      {/* Sticky Unlock Bar */}
      <View style={s.stickyBar}>
        <View>
          <Text style={s.stickyLabel}>UNLOCK CONTACT</Text>
          <Text style={s.stickySub}>Phone + WhatsApp + Exact Location</Text>
        </View>
        <TouchableOpacity
          style={s.unlockBtn}
          onPress={() => navigate('subscription', { listing: pet })}
          activeOpacity={0.85}
        >
          <Text style={s.unlockTxt}>🔓 Unlock</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

// Calculate age from DOB
function calculateAge(dob) {
  if (!dob) return 'Young';
  const birth = new Date(dob);
  const now   = new Date();
  const weeks = Math.floor((now - birth) / (1000 * 60 * 60 * 24 * 7));
  if (weeks < 16) return `${weeks} weeks`;
  const months = Math.floor(weeks / 4);
  if (months < 12) return `${months} months`;
  return `${Math.floor(months / 12)} year${Math.floor(months / 12) > 1 ? 's' : ''}`;
}

const s = StyleSheet.create({
  safe:          { flex: 1, backgroundColor: '#080a09' },
  header:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)' },
  headerBtn:     { width: 38, height: 38, borderRadius: 19, backgroundColor: '#1d221d', alignItems: 'center', justifyContent: 'center' },
  headerBtnTxt:  { color: '#eef2ee', fontSize: 18 },
  headerTitle:   { color: '#eef2ee', fontSize: 17, fontWeight: '600' },
  photoSlide:    { width, height: width * 0.75, alignItems: 'center', justifyContent: 'center' },
  photoEmoji:    { fontSize: 90, opacity: 0.35 },
  dots:          { position: 'absolute', bottom: 12, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 5 },
  dot:           { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.3)' },
  dotActive:     { backgroundColor: '#72e85c', width: 16 },
  newBadge:      { position: 'absolute', top: 12, left: 12, backgroundColor: '#c8a84a', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  newBadgeTxt:   { color: '#080a09', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  photoCnt:      { position: 'absolute', top: 12, right: 12, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  photoCntTxt:   { color: '#eef2ee', fontSize: 11 },
  viewStrip:     { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 9, backgroundColor: '#161a16', borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)' },
  viewTxt:       { color: '#72e85c', fontSize: 12, fontWeight: '500' },
  section:       { paddingHorizontal: 16, paddingVertical: 16 },
  secLabel:      { color: '#7a8a7a', fontSize: 10, fontWeight: '700', letterSpacing: 1.5, marginBottom: 12 },
  divider:       { height: 1, backgroundColor: 'rgba(255,255,255,0.07)', marginHorizontal: 16 },
  nameRow:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 },
  petName:       { color: '#eef2ee', fontSize: 28, fontWeight: '700' },
  price:         { color: '#72e85c', fontSize: 22, fontWeight: '700' },
  breed:         { color: '#7a8a7a', fontSize: 14, marginBottom: 14 },
  pills:         { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  pill:          { backgroundColor: '#1d221d', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  pillTxt:       { color: '#eef2ee', fontSize: 12 },
  healthBadge:   { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(114,232,92,0.08)', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: 'rgba(114,232,92,0.2)' },
  healthTxt:     { color: '#72e85c', fontSize: 12, fontWeight: '500', flex: 1 },
  aboutTxt:      { color: '#7a8a7a', fontSize: 14, lineHeight: 22 },
  breederCard:   { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1d221d', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', gap: 12 },
  breederAvatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#161a16', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#72e85c' },
  breederName:   { color: '#eef2ee', fontSize: 15, fontWeight: '600' },
  blueTick:      { width: 20, height: 20, borderRadius: 10, backgroundColor: '#1877f2', alignItems: 'center', justifyContent: 'center' },
  blueTickTxt:   { color: '#fff', fontSize: 11, fontWeight: '800' },
  breederMeta:   { color: '#7a8a7a', fontSize: 11, marginTop: 2 },
  mapBox:        { height: 155, borderRadius: 14, overflow: 'hidden', position: 'relative', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  mapBg:         { flex: 1, backgroundColor: '#161a16', alignItems: 'center', justifyContent: 'center' },
  mapGrid:       { color: 'rgba(255,255,255,0.07)', fontSize: 20, letterSpacing: 6, lineHeight: 28 },
  mapOverlay:    { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(8,10,9,0.78)', alignItems: 'center', justifyContent: 'center', gap: 5 },
  mapCity:       { color: '#eef2ee', fontSize: 16, fontWeight: '700' },
  mapSub:        { color: '#7a8a7a', fontSize: 12 },
  safetyTip:     { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginHorizontal: 16, marginVertical: 14, backgroundColor: 'rgba(200,168,74,0.08)', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: 'rgba(200,168,74,0.18)' },
  safetyTxt:     { color: '#c8a84a', fontSize: 12, lineHeight: 18, flex: 1 },
  reviewCard:    { backgroundColor: '#1d221d', borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', gap: 5 },
  reviewBuyer:   { color: '#eef2ee', fontSize: 13, fontWeight: '600' },
  reviewBody:    { color: '#7a8a7a', fontSize: 13, lineHeight: 19 },
  metBadge:      { alignSelf: 'flex-start', backgroundColor: 'rgba(114,232,92,0.10)', borderRadius: 5, paddingHorizontal: 7, paddingVertical: 2, borderWidth: 1, borderColor: 'rgba(114,232,92,0.2)' },
  metTxt:        { color: '#72e85c', fontSize: 10, fontWeight: '600' },
  stickyBar:     { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#0f1210', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.07)', paddingBottom: 28, paddingTop: 12, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stickyLabel:   { color: '#eef2ee', fontSize: 13, fontWeight: '700' },
  stickySub:     { color: '#7a8a7a', fontSize: 11, marginTop: 2 },
  unlockBtn:     { backgroundColor: '#72e85c', borderRadius: 14, paddingHorizontal: 22, paddingVertical: 13 },
  unlockTxt:     { color: '#080a09', fontSize: 15, fontWeight: '800' },
});