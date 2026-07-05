import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, SafeAreaView, StatusBar, Dimensions, Share,
  Image, Alert,
} from 'react-native';
import { supabase } from '../lib/supabase';

const { width } = Dimensions.get('window');
const CARD_W = (width - 52) / 2;

const FALLBACK_EMOJI = { dog: '🐕', cat: '🐈' };

function Stars({ rating, size = 12 }) {
  return (
    <View style={{ flexDirection: 'row', gap: 1 }}>
      {[1,2,3,4,5].map(i => (
        <Text key={i} style={{ fontSize: size, color: i <= Math.round(rating) ? '#c8a84a' : '#2e382e' }}>★</Text>
      ))}
    </View>
  );
}

function relativeDate(iso) {
  if (!iso) return '';
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days <= 0)  return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7)   return `${days} days ago`;
  if (days < 30)  return `${Math.floor(days / 7)} week${days >= 14 ? 's' : ''} ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function BreederProfile({ listing, navigate, user }) {
  const pet     = listing || {};
  const breeder = pet.breeders || {};
  const breederId   = breeder.id || pet.breeder_id || null;
  const breederName = breeder.name || pet.breederName || 'Breeder';

  const [breederListings, setBreederListings] = useState([]);
  const [reviews,         setReviews]         = useState([]);

  useEffect(() => {
    if (!breederId) return;
    let cancelled = false;
    (async () => {
      const [listRes, revRes] = await Promise.all([
        supabase
          .from('listings')
          .select(`
            id, name, breed, type, gender, price, description,
            status, is_new, dob, photos, created_at,
            breeders (
              id, name, verified, city, city_lat, city_lng,
              member_since, user_id,
              users ( phone )
            )
          `)
          .eq('breeder_id', breederId)
          .eq('status', 'available')
          .order('created_at', { ascending: false }),
        supabase
          .from('reviews')
          .select('id, buyer_id, rating, body, met_in_person, created_at, users ( name )')
          .eq('breeder_id', breederId)
          .order('created_at', { ascending: false }),
      ]);
      if (cancelled) return;
      setBreederListings(listRes.data || []);
      setReviews(revRes.data || []);
    })();
    return () => { cancelled = true; };
  }, [breederId]);

  const reviewCount = reviews.length;
  const avgRating   = reviewCount > 0
    ? Math.round((reviews.reduce((sum, r) => sum + (r.rating || 0), 0) / reviewCount) * 10) / 10
    : null;
  const memberSince = breeder.member_since || pet.breederMember || '—';
  const breeds      = [...new Set(breederListings.map(l => l.breed).filter(Boolean))];

  const handleShare = () => {
    Share.share({
      title: `${breederName} on GetPet`,
      message: `Check out ${breederName}'s pets on GetPet! They have ${breeds.join(', ') || 'great pets'} available in ${breeder.city || 'your area'}. Download GetPet to see their listings.`,
    });
  };

  const handleReport = () => {
    Alert.alert(
      'Report this breeder?',
      'Our team will review this breeder and their listings.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Report',
          style: 'destructive',
          onPress: async () => {
            if (!user?.id || !pet.id) return;
            const { error } = await supabase.from('reports').insert({
              reporter_id: user.id,
              listing_id:  pet.id,
              reason:      'Reported from breeder profile',
            });
            if (error) Alert.alert('Could not send report', error.message);
            else Alert.alert('Report received', 'Thanks for keeping GetPet safe. Our team will take a look. 🛡️');
          },
        },
      ],
    );
  };

  const stats = [
    { label: 'Listings', value: breederListings.length },
    { label: 'Reviews',  value: reviewCount },
    { label: 'Rating',   value: avgRating ?? '—' },
    { label: 'Since',    value: memberSince },
  ];

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#080a09" />

      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigate('listingDetail', { listing })}>
          <Text style={s.backTxt}>←</Text>
        </TouchableOpacity>
        <Text style={s.headerTitle}>Breeder Profile</Text>
        <TouchableOpacity style={s.shareBtn} onPress={handleShare}>
          <Text style={{ fontSize: 16 }}>⬆️</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>

        {/* Profile hero */}
        <View style={s.profileHero}>
          <View style={s.avatar}>
            <Text style={{ fontSize: 36 }}>👤</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <Text style={s.breederName}>{breederName}</Text>
            {breeder.verified && (
              <View style={s.blueTick}><Text style={s.blueTickTxt}>✓</Text></View>
            )}
          </View>
          {avgRating ? <Stars rating={avgRating} size={14} /> : <Text style={s.noRating}>No ratings yet</Text>}
          <Text style={s.location}>📍 {breeder.city || pet.city || 'India'}</Text>
        </View>

        {/* Stats row */}
        <View style={s.statsRow}>
          {stats.map((st, i) => (
            <View key={i} style={[s.statBox, i < stats.length - 1 && s.statBorder]}>
              <Text style={s.statVal}>{st.value}</Text>
              <Text style={s.statLbl}>{st.label}</Text>
            </View>
          ))}
        </View>

        {/* About */}
        <View style={s.section}>
          <Text style={s.secLabel}>ABOUT</Text>
          <Text style={s.aboutTxt}>
            {breeds.length > 0
              ? `Breeder specialising in ${breeds.join(', ')}. All pets are raised at home, well socialised, and come with full documentation.`
              : 'This breeder hasn\'t added any active listings yet.'}
          </Text>
        </View>

        <View style={s.divider} />

        {/* Badges — only shown when backed by real data */}
        {(() => {
          const badges = [
            ...(breeder.verified ? [{ icon: '✓', label: 'ID Verified' }] : []),
            ...(avgRating >= 4.5 && reviewCount >= 3 ? [{ icon: '⭐', label: 'Top Rated' }] : []),
            ...(reviewCount >= 10 ? [{ icon: '🤝', label: `${reviewCount} Buyers Served` }] : []),
          ];
          if (badges.length === 0) return null;
          return (
            <>
              <View style={s.section}>
                <Text style={s.secLabel}>BADGES</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {badges.map((b, i) => (
                    <View key={i} style={s.badge}>
                      <Text style={{ fontSize: 13 }}>{b.icon}</Text>
                      <Text style={s.badgeTxt}>{b.label}</Text>
                    </View>
                  ))}
                </View>
              </View>
              <View style={s.divider} />
            </>
          );
        })()}

        {/* Active Listings */}
        <View style={s.section}>
          <Text style={s.secLabel}>ACTIVE LISTINGS ({breederListings.length})</Text>
          <View style={s.grid}>
            {breederListings.map(item => {
              const photoUrl = item.photos?.[0] || null;
              const emoji    = FALLBACK_EMOJI[item.type] || '🐾';
              return (
                <TouchableOpacity
                  key={item.id}
                  style={s.card}
                  onPress={() => navigate('listingDetail', { listing: item })}
                  activeOpacity={0.85}
                >
                  <View style={s.cardImg}>
                    {photoUrl ? (
                      <Image source={{ uri: photoUrl }} style={s.cardPhoto} resizeMode="cover" />
                    ) : (
                      <Text style={s.cardEmoji}>{emoji}</Text>
                    )}
                    {item.is_new && (
                      <View style={s.newBadge}><Text style={s.newTxt}>NEW</Text></View>
                    )}
                  </View>
                  <View style={s.cardInfo}>
                    <Text style={s.cardBreed} numberOfLines={1}>{item.breed}</Text>
                    <Text style={s.cardName}>{item.name}</Text>
                    <Text style={s.cardPrice}>₹{(item.price || 0).toLocaleString()}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={s.divider} />

        {/* Reviews */}
        <View style={s.section}>
          <Text style={s.secLabel}>REVIEWS ({reviewCount})</Text>
          {reviewCount === 0 ? (
            <Text style={s.noReviews}>No reviews yet for this breeder.</Text>
          ) : (
            reviews.map(r => (
              <View key={r.id} style={s.reviewCard}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                  <Text style={s.reviewBuyer}>{r.users?.name || 'GetPet Buyer'}</Text>
                  <Text style={{ color: '#7a8a7a', fontSize: 11 }}>{relativeDate(r.created_at)}</Text>
                </View>
                <Stars rating={r.rating} size={11} />
                <Text style={s.reviewBody}>{r.body}</Text>
                {r.met_in_person && (
                  <View style={s.metBadge}><Text style={s.metTxt}>✓ Met in person & verified legit</Text></View>
                )}
              </View>
            ))
          )}
        </View>

        {/* Report */}
        <TouchableOpacity style={s.reportBtn} onPress={handleReport}>
          <Text style={s.reportTxt}>🚩 Report this breeder</Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:         { flex: 1, backgroundColor: '#080a09' },
  header:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)' },
  backBtn:      { width: 38, height: 38, borderRadius: 19, backgroundColor: '#1d221d', alignItems: 'center', justifyContent: 'center' },
  backTxt:      { color: '#eef2ee', fontSize: 18 },
  headerTitle:  { color: '#eef2ee', fontSize: 17, fontWeight: '600' },
  shareBtn:     { width: 38, height: 38, borderRadius: 19, backgroundColor: '#1d221d', alignItems: 'center', justifyContent: 'center' },
  profileHero:  { alignItems: 'center', paddingTop: 28, paddingBottom: 20, paddingHorizontal: 24 },
  avatar:       { width: 80, height: 80, borderRadius: 40, backgroundColor: '#1d221d', alignItems: 'center', justifyContent: 'center', borderWidth: 2.5, borderColor: '#72e85c', marginBottom: 14 },
  breederName:  { color: '#eef2ee', fontSize: 22, fontWeight: '700' },
  blueTick:     { width: 24, height: 24, borderRadius: 12, backgroundColor: '#1877f2', alignItems: 'center', justifyContent: 'center' },
  blueTickTxt:  { color: '#fff', fontSize: 13, fontWeight: '800' },
  noRating:     { color: '#7a8a7a', fontSize: 12 },
  location:     { color: '#7a8a7a', fontSize: 13, marginTop: 6 },
  statsRow:     { flexDirection: 'row', marginHorizontal: 16, backgroundColor: '#0f1210', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', marginBottom: 6 },
  statBox:      { flex: 1, alignItems: 'center', paddingVertical: 16 },
  statBorder:   { borderRightWidth: 1, borderRightColor: 'rgba(255,255,255,0.07)' },
  statVal:      { color: '#72e85c', fontSize: 18, fontWeight: '700', marginBottom: 3 },
  statLbl:      { color: '#7a8a7a', fontSize: 11 },
  section:      { paddingHorizontal: 16, paddingVertical: 16 },
  secLabel:     { color: '#7a8a7a', fontSize: 10, fontWeight: '700', letterSpacing: 1.5, marginBottom: 12 },
  divider:      { height: 1, backgroundColor: 'rgba(255,255,255,0.07)', marginHorizontal: 16 },
  aboutTxt:     { color: '#7a8a7a', fontSize: 14, lineHeight: 22 },
  badge:        { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#1d221d', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  badgeTxt:     { color: '#eef2ee', fontSize: 12 },
  grid:         { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card:         { width: CARD_W, backgroundColor: '#0f1210', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', overflow: 'hidden' },
  cardImg:      { height: 120, backgroundColor: '#1d221d', alignItems: 'center', justifyContent: 'center', position: 'relative' },
  cardPhoto:    { width: '100%', height: '100%', position: 'absolute', top: 0, left: 0 },
  cardEmoji:    { fontSize: 50 },
  newBadge:     { position: 'absolute', top: 8, left: 8, backgroundColor: '#c8a84a', borderRadius: 100, paddingHorizontal: 7, paddingVertical: 2 },
  newTxt:       { fontSize: 9, fontWeight: '700', color: '#080a09' },
  cardInfo:     { padding: 10 },
  cardBreed:    { fontSize: 11, color: '#7a8a7a', marginBottom: 2 },
  cardName:     { fontSize: 14, fontWeight: '600', color: '#eef2ee', marginBottom: 4 },
  cardPrice:    { fontSize: 13, fontWeight: '600', color: '#72e85c' },
  noReviews:    { color: '#7a8a7a', fontSize: 13, lineHeight: 19 },
  reviewCard:   { backgroundColor: '#0f1210', borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', gap: 5 },
  reviewBuyer:  { color: '#eef2ee', fontSize: 13, fontWeight: '600' },
  reviewBody:   { color: '#7a8a7a', fontSize: 13, lineHeight: 19 },
  metBadge:     { alignSelf: 'flex-start', backgroundColor: 'rgba(114,232,92,0.10)', borderRadius: 5, paddingHorizontal: 7, paddingVertical: 2, borderWidth: 1, borderColor: 'rgba(114,232,92,0.2)' },
  metTxt:       { color: '#72e85c', fontSize: 10, fontWeight: '600' },
  reportBtn:    { alignSelf: 'center', padding: 12, marginBottom: 8 },
  reportTxt:    { color: '#e24b4b', fontSize: 13, opacity: 0.7 },
});
