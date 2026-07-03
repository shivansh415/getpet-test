import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, SafeAreaView, StatusBar, Dimensions,
} from 'react-native';
import { LISTINGS } from '../data/mockListings';

const { width } = Dimensions.get('window');
const CARD_W = (width - 52) / 2;

// Mock saved: first 3 listings
const SAVED_IDS = ['1', '2', '5'];

export default function SavedScreen({ navigate }) {
  const [savedIds, setSavedIds] = useState(SAVED_IDS);
  const savedListings = LISTINGS.filter(l => savedIds.includes(l.id));

  const unsave = (id) => setSavedIds(prev => prev.filter(i => i !== id));

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#080a09" />

      <View style={s.header}>
        <Text style={s.title}>Saved</Text>
        <Text style={s.count}>{savedListings.length} pets</Text>
      </View>

      {savedListings.length === 0 ? (
        <View style={s.empty}>
          <Text style={{ fontSize: 48, marginBottom: 16 }}>🤍</Text>
          <Text style={s.emptyTitle}>No saved pets yet</Text>
          <Text style={s.emptySub}>Tap the heart on any listing to save it here</Text>
          <TouchableOpacity style={s.browseBtn} onPress={() => navigate('home')}>
            <Text style={s.browseTxt}>Browse Listings →</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={s.grid}>
            {savedListings.map(item => (
              <TouchableOpacity
                key={item.id}
                style={s.card}
                onPress={() => navigate('listingDetail', { listing: item })}
                activeOpacity={0.85}
              >
                <View style={s.cardImg}>
                  <Text style={s.cardEmoji}>{item.emoji}</Text>
                  <TouchableOpacity style={s.heartBtn} onPress={() => unsave(item.id)}>
                    <Text style={{ fontSize: 16 }}>❤️</Text>
                  </TouchableOpacity>
                  {item.isNew && (
                    <View style={s.newBadge}><Text style={s.newTxt}>NEW</Text></View>
                  )}
                </View>
                <View style={s.cardInfo}>
                  <Text style={s.cardBreed}>{item.breed}</Text>
                  <Text style={s.cardName}>{item.name}</Text>
                  <View style={s.cardFoot}>
                    <Text style={s.cardPrice}>₹{item.price.toLocaleString()}</Text>
                    <Text style={s.cardDist}>{item.dist}</Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))}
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
