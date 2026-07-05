import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, SafeAreaView, StatusBar, TextInput,
  KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { supabase } from '../lib/supabase';
import { track } from '../lib/analytics';

function timeLabel(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

// 1:1 conversation between the current user and one counterpart.
// params: otherUserId, otherName, listingId (optional)
export default function ChatScreen({ navigate, user, otherUserId, otherName, listingId }) {
  const [messages, setMessages] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [input,    setInput]    = useState('');
  const [sending,  setSending]  = useState(false);
  const scrollRef = useRef(null);

  const scrollDown = () => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);

  const load = useCallback(async () => {
    if (!user?.id || !otherUserId) return;
    const { data } = await supabase
      .from('messages')
      .select('id, sender_id, recipient_id, body, created_at')
      .or(`and(sender_id.eq.${user.id},recipient_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},recipient_id.eq.${user.id})`)
      .order('created_at', { ascending: true })
      .limit(200);
    setMessages(prev => {
      const next = data || [];
      if (next.length !== prev.length) scrollDown();
      return next;
    });
    setLoading(false);
    // Mark incoming unread messages as read.
    supabase.from('messages').update({ read_at: new Date().toISOString() })
      .eq('recipient_id', user.id).eq('sender_id', otherUserId).is('read_at', null).then(() => {});
  }, [user?.id, otherUserId]);

  useEffect(() => {
    load();
    const t = setInterval(load, 5000); // lightweight polling
    return () => clearInterval(t);
  }, [load]);

  const send = async () => {
    const body = input.trim();
    if (!body || sending) return;
    setSending(true);
    setInput('');
    try {
      const { data, error } = await supabase
        .from('messages')
        .insert({ sender_id: user.id, recipient_id: otherUserId, listing_id: listingId || null, body })
        .select('id, sender_id, recipient_id, body, created_at')
        .single();
      if (error) throw error;
      setMessages(prev => [...prev, data]);
      track('message_sent', { listing_id: listingId });
      scrollDown();
    } catch (e) {
      setInput(body); // restore on failure
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#080a09" />
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigate('profile')}>
          <Text style={s.backTxt}>←</Text>
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.headerName}>{otherName || 'Conversation'}</Text>
          <Text style={s.headerSub}>In-app chat</Text>
        </View>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {loading ? (
          <View style={s.center}><ActivityIndicator color="#72e85c" /></View>
        ) : (
          <ScrollView ref={scrollRef} contentContainerStyle={{ padding: 16, gap: 8 }}
            onContentSizeChange={scrollDown} showsVerticalScrollIndicator={false}>
            {messages.length === 0 && (
              <Text style={s.empty}>No messages yet. Say hello 👋</Text>
            )}
            {messages.map(m => {
              const mine = m.sender_id === user.id;
              return (
                <View key={m.id} style={[s.row, mine && s.rowMine]}>
                  <View style={[s.bubble, mine ? s.bubbleMine : s.bubbleTheirs]}>
                    <Text style={[s.body, mine && s.bodyMine]}>{m.body}</Text>
                    <Text style={[s.time, mine && s.timeMine]}>{timeLabel(m.created_at)}</Text>
                  </View>
                </View>
              );
            })}
          </ScrollView>
        )}

        <View style={s.inputBar}>
          <TextInput
            style={s.input}
            placeholder="Type a message…"
            placeholderTextColor="#7a8a7a"
            value={input}
            onChangeText={setInput}
            multiline
            maxLength={1000}
          />
          <TouchableOpacity style={[s.sendBtn, (!input.trim() || sending) && s.sendBtnOff]} onPress={send} disabled={!input.trim() || sending}>
            <Text style={s.sendTxt}>↑</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:       { flex: 1, backgroundColor: '#080a09' },
  header:     { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)' },
  backBtn:    { width: 38, height: 38, borderRadius: 19, backgroundColor: '#1d221d', alignItems: 'center', justifyContent: 'center' },
  backTxt:    { color: '#eef2ee', fontSize: 18 },
  headerName: { color: '#eef2ee', fontSize: 16, fontWeight: '600' },
  headerSub:  { color: '#72e85c', fontSize: 11, marginTop: 2 },
  center:     { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty:      { color: '#7a8a7a', fontSize: 13, textAlign: 'center', marginTop: 40 },
  row:        { flexDirection: 'row' },
  rowMine:    { justifyContent: 'flex-end' },
  bubble:     { maxWidth: '80%', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 9 },
  bubbleTheirs:{ backgroundColor: '#1d221d', borderBottomLeftRadius: 4 },
  bubbleMine: { backgroundColor: '#72e85c', borderBottomRightRadius: 4 },
  body:       { color: '#eef2ee', fontSize: 14, lineHeight: 20 },
  bodyMine:   { color: '#080a09' },
  time:       { color: '#7a8a7a', fontSize: 10, marginTop: 4, alignSelf: 'flex-end' },
  timeMine:   { color: 'rgba(8,10,9,0.55)' },
  inputBar:   { flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.07)', backgroundColor: '#080a09' },
  input:      { flex: 1, backgroundColor: '#1d221d', borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10, color: '#eef2ee', fontSize: 14, maxHeight: 120, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  sendBtn:    { width: 42, height: 42, borderRadius: 21, backgroundColor: '#72e85c', alignItems: 'center', justifyContent: 'center' },
  sendBtnOff: { backgroundColor: '#2e382e' },
  sendTxt:    { color: '#080a09', fontSize: 18, fontWeight: '700' },
});
