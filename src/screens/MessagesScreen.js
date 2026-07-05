import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, SafeAreaView, StatusBar, ActivityIndicator, RefreshControl,
} from 'react-native';
import { supabase } from '../lib/supabase';

function relTime(iso) {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1)  return 'now';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)  return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 7)  return `${days}d`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export default function MessagesScreen({ navigate, user }) {
  const [threads,    setThreads]    = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!user?.id) { setLoading(false); return; }
    const { data } = await supabase
      .from('messages')
      .select('id, sender_id, recipient_id, body, created_at, read_at, sender:users!sender_id(id,name), recipient:users!recipient_id(id,name)')
      .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
      .order('created_at', { ascending: false })
      .limit(200);

    // Group by the other participant, keeping the most recent message.
    const byPartner = new Map();
    for (const m of (data || [])) {
      const mine = m.sender_id === user.id;
      const other = mine ? m.recipient : m.sender;
      if (!other?.id) continue;
      if (!byPartner.has(other.id)) {
        byPartner.set(other.id, {
          otherUserId: other.id,
          otherName:   other.name || 'GetPet user',
          lastBody:    m.body,
          lastAt:      m.created_at,
          unread:      !mine && !m.read_at,
        });
      }
    }
    setThreads([...byPartner.values()]);
    setLoading(false);
    setRefreshing(false);
  }, [user?.id]);

  useEffect(() => { load(); }, [load]);

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#080a09" />
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigate('profile')}>
          <Text style={s.backTxt}>←</Text>
        </TouchableOpacity>
        <Text style={s.title}>Messages</Text>
        <View style={{ width: 38 }} />
      </View>

      {loading ? (
        <View style={s.center}><ActivityIndicator color="#72e85c" /></View>
      ) : threads.length === 0 ? (
        <View style={s.center}>
          <Text style={{ fontSize: 44, marginBottom: 14 }}>💬</Text>
          <Text style={s.emptyTitle}>No conversations yet</Text>
          <Text style={s.emptySub}>After you unlock a breeder (or a buyer unlocks you), you can chat here.</Text>
        </View>
      ) : (
        <ScrollView
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor="#72e85c" colors={['#72e85c']} />}
          showsVerticalScrollIndicator={false}
        >
          {threads.map(t => (
            <TouchableOpacity
              key={t.otherUserId}
              style={s.row}
              onPress={() => navigate('chat', { otherUserId: t.otherUserId, otherName: t.otherName })}
              activeOpacity={0.8}
            >
              <View style={s.avatar}><Text style={s.avatarTxt}>{t.otherName[0]?.toUpperCase()}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{t.otherName}</Text>
                <Text style={[s.preview, t.unread && s.previewUnread]} numberOfLines={1}>{t.lastBody}</Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 6 }}>
                <Text style={s.time}>{relTime(t.lastAt)}</Text>
                {t.unread && <View style={s.dot} />}
              </View>
            </TouchableOpacity>
          ))}
          <View style={{ height: 32 }} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:       { flex: 1, backgroundColor: '#080a09' },
  header:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)' },
  backBtn:    { width: 38, height: 38, borderRadius: 19, backgroundColor: '#1d221d', alignItems: 'center', justifyContent: 'center' },
  backTxt:    { color: '#eef2ee', fontSize: 18 },
  title:      { color: '#eef2ee', fontSize: 17, fontWeight: '600' },
  center:     { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
  emptyTitle: { color: '#eef2ee', fontSize: 18, fontWeight: '600', marginBottom: 8 },
  emptySub:   { color: '#7a8a7a', fontSize: 14, textAlign: 'center', lineHeight: 20 },
  row:        { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  avatar:     { width: 46, height: 46, borderRadius: 23, backgroundColor: '#1d221d', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(114,232,92,0.3)' },
  avatarTxt:  { color: '#72e85c', fontSize: 18, fontWeight: '700' },
  name:       { color: '#eef2ee', fontSize: 15, fontWeight: '600', marginBottom: 3 },
  preview:    { color: '#7a8a7a', fontSize: 13 },
  previewUnread: { color: '#eef2ee', fontWeight: '500' },
  time:       { color: '#7a8a7a', fontSize: 11 },
  dot:        { width: 9, height: 9, borderRadius: 5, backgroundColor: '#72e85c' },
});
