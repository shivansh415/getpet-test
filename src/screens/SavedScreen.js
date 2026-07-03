import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, SafeAreaView, StatusBar, Dimensions,
  Image, ActivityIndicator, RefreshControl,
} from 'react-native';
import { supabase } from '../lib/supabase';

const { width } = Dimensions.get('window');
const CARD_W = (width - 52) / 2;

const FALLBACK_EMOJI = { dog: '🐕', cat: '🐈' };

export default function SavedScreen({ navigate, user }) {
  const [favorites,  setFavorites]  = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error,      setError]      = useState('');

  const fetchFavorites = useCallback(async () => {
    if (!user?.id) { setLoading(false); return; }
    try {
      setError('');
      const { data, error } = await supabase
        .from('favorites')
        .select(`
          id, listing_id, created_at,
          listings (
            id, name, breed, type, gender, price, description,
            status, is_new, dob, photos, created_at,
            breeders (
              id, name, verified, city, city_lat, city_lng,
              member_since, user_id,
              users ( phone )
            )
          )
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setFavorites((data || []).filter(f => f.listings)); // drop favorites of deleted listings
    } catch (e) {
      setError('Could not load saved pets. Pull down to retry.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id]);

  useEffect(() => { fetchFavorites(); }, [fetchFavorites]);

  const onRefresh = () => { setRefreshing(true); fetchFavorites(); };

  const unsave = async (favId) => {
    setFavorites(prev => prev.filter(f => f.id !== favId)); // optimistic
    const { error } = await supabase.from('favorites').delete().eq('id', favId);
    if (error) fetchFavorites(); // roll back on failure
  };

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#080a09" />

      <View style={s.header}>
        <Text style={s.title}>Saved</Text>
        <Text style={s.count}>{favorites.length} pets</Text>
      </View>

      {loading ? (
        <View style={s.empty}>
          <ActivityIndicator color="#72e85c" />
        </View>
      ) : favorites.length === 0 ? (
        <ScrollView
          contentContainerStyle={{ flex: 1 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#72e85c" colors={['#72e85c']} />
          }
        >
          <View style={s.empty}>
            <Text style={{ fontSize: 48, marginBottom: 16 }}>🤍</Text>
            <Text style={s.emptyTitle}>{error ? 'Something went wrong' : 'No saved pets yet'}</Text>
            <Text style={s.emptySub}>{error || 'Tap the heart on any listing to save it here'}</Text>
            <TouchableOpacity style={s.browseBtn} onPress={() => navigate('home')}>
              <Text style={s.browseTxt}>Browse Listings →</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#72e85c" colors={['#72e85c']} />
          }
        >
          <View style={s.grid}>
            {favorites.map(fav => {
              const item     = fav.listings;
              const photoUrl = item.photos?.[0] || null;
              const emoji    = FALLBACK_EMOJI[item.type] || '🐾';
              return (
                <TouchableOpacity
                  key={fav.id}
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
                    <TouchableOpacity style={s.heartBtn} onPress={() => unsave(fav.id)}>
                      <Text style={{ fontSize: 16 }}>❤️</Text>
                    </TouchableOpacity>
                    {item.is_new && (
                      <View style={s.newBadge}><Text style={s.newTxt}>NEW</Text></View>
                    )}
                  </View>
                  <View style={s.cardInfo}>
                    <Text style={s.cardBreed} numberOfLines={1}>{item.breed}</Text>
                    <Text style={s.cardName}>{item.name}</Text>
                    <View style={s.cardFoot}>
                      <Text style={s.cardPrice}>₹{(item.price || 0).toLocaleString()}</Text>
                      <Text style={s.cardDist}>{item.breeders?.city || ''}</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
          <View style={{ height: 32 }} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:       { flex: 1, backgroundColor: '#080a09' },
  header:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)' },
  title:      { color: '#eef2ee', fontSize: 22, fontWeight: '700' },
  count:      { color: '#7a8a7a', fontSize: 13 },
  empty:      { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
  emptyTitle: { color: '#eef2ee', fontSize: 18, fontWeight: '600', marginBottom: 8 },
  emptySub:   { color: '#7a8a7a', fontSize: 14, textAlign: 'center', lineHeight: 20, marginBottom: 24 },
  browseBtn:  { backgroundColor: '#72e85c', borderRadius: 14, paddingHorizontal: 22, paddingVertical: 13 },
  browseTxt:  { color: '#080a09', fontSize: 14, fontWeight: '700' },
  grid:       { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 20, paddingTop: 16, gap: 12 },
  card:       { width: CARD_W, backgroundColor: '#0f1210', borderRadius: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', overflow: 'hidden' },
  cardImg:    { height: 140, backgroundColor: '#1d221d', alignItems: 'center', justifyContent: 'center', position: 'relative' },
  cardPhoto:  { width: '100%', height: '100%', position: 'absolute', top: 0, left: 0 },
  cardEmoji:  { fontSize: 58 },
  heartBtn:   { position: 'absolute', top: 8, right: 8, width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' },
  newBadge:   { position: 'absolute', top: 8, left: 8, backgroundColor: '#c8a84a', borderRadius: 100, paddingHorizontal: 7, paddingVertical: 2 },
  newTxt:     { fontSize: 9, fontWeight: '700', color: '#080a09' },
  cardInfo:   { padding: 10 },
  cardBreed:  { fontSize: 12, color: '#7a8a7a', marginBottom: 2 },
  cardName:   { fontSize: 15, fontWeight: '600', color: '#eef2ee', marginBottom: 6 },
  cardFoot:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardPrice:  { fontSize: 14, fontWeight: '600', color: '#72e85c' },
  cardDist:   { fontSize: 11, color: '#7a8a7a' },
});
