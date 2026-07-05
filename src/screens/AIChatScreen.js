import React, { useState, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, SafeAreaView, StatusBar, TextInput, KeyboardAvoidingView, Platform,
} from 'react-native';
import { supabase } from '../lib/supabase';
import { track } from '../lib/analytics';

const QUICK_PROMPTS = [
  'How does GetPet work?',
  'How do I unlock a contact?',
  'How does verification work?',
  'What breeds are available?',
  'How do subscriptions work?',
  'Is it safe to buy here?',
];

const FALLBACK_REPLY = "Sorry, I'm having trouble reaching the assistant right now. In the meantime: browse listings free, then tap 🔓 Unlock on a listing to subscribe and reveal the breeder's contact. Plans start at ₹199. Please try again in a moment! 🐾";

const INITIAL_MESSAGES = [
  {
    id: '0',
    from: 'bot',
    text: 'Hi! 👋 I\'m GetPet\'s AI support assistant. I can help you understand how the app works, plans and verification, safety, or choosing a pet. What would you like to know?',
    time: 'Just now',
  },
];

export default function AIChatScreen() {
  const [messages, setMessages] = useState(INITIAL_MESSAGES);
  const [input,    setInput]    = useState('');
  const [typing,   setTyping]   = useState(false);
  const scrollRef  = useRef(null);

  const scrollDown = () => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);

  const sendMessage = async (text) => {
    if (!text.trim() || typing) return;
    const userMsg = { id: Date.now().toString(), from: 'user', text: text.trim(), time: 'Just now' };
    const history = [...messages, userMsg];
    setMessages(history);
    setInput('');
    setTyping(true);
    scrollDown();
    track('ai_chat_message', { length: text.trim().length });

    let reply = FALLBACK_REPLY;
    try {
      const { data, error } = await supabase.functions.invoke('ai-chat', {
        body: { messages: history.map(m => ({ from: m.from, text: m.text })) },
      });
      if (!error && data?.reply) reply = data.reply;
    } catch (e) {
      // keep the fallback reply
    }

    setMessages(prev => [...prev, { id: (Date.now() + 1).toString(), from: 'bot', text: reply, time: 'Just now' }]);
    setTyping(false);
    scrollDown();
  };

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#080a09" />

      {/* Header */}
      <View style={s.header}>
        <View style={s.botAvatar}>
          <Text style={{ fontSize: 18 }}>🐾</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.botName}>GetPet Assistant</Text>
          <Text style={s.botStatus}>🟢 Online · AI assistant</Text>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        {/* Messages */}
        <ScrollView
          ref={scrollRef}
          style={s.msgList}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 16, gap: 12 }}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          {messages.map(msg => (
            <View
              key={msg.id}
              style={[s.msgRow, msg.from === 'user' && s.msgRowUser]}
            >
              {msg.from === 'bot' && (
                <View style={s.msgAvatar}>
                  <Text style={{ fontSize: 14 }}>🐾</Text>
                </View>
              )}
              <View style={[s.bubble, msg.from === 'user' ? s.bubbleUser : s.bubbleBot]}>
                <Text style={[s.bubbleTxt, msg.from === 'user' && s.bubbleTxtUser]}>
                  {msg.text}
                </Text>
              </View>
            </View>
          ))}

          {typing && (
            <View style={s.msgRow}>
              <View style={s.msgAvatar}>
                <Text style={{ fontSize: 14 }}>🐾</Text>
              </View>
              <View style={s.bubbleBot}>
                <Text style={s.typingDots}>● ● ●</Text>
              </View>
            </View>
          )}
        </ScrollView>

        {/* Quick prompts */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={s.quickScroll}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
        >
          {QUICK_PROMPTS.map(q => (
            <TouchableOpacity key={q} style={s.quickPill} onPress={() => sendMessage(q)}>
              <Text style={s.quickTxt}>{q}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Input bar */}
        <View style={s.inputBar}>
          <TextInput
            style={s.input}
            placeholder="Ask anything..."
            placeholderTextColor="#7a8a7a"
            value={input}
            onChangeText={setInput}
            multiline
            maxLength={300}
          />
          <TouchableOpacity
            style={[s.sendBtn, !input.trim() && s.sendBtnDisabled]}
            onPress={() => sendMessage(input)}
            disabled={!input.trim()}
          >
            <Text style={s.sendTxt}>↑</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:           { flex: 1, backgroundColor: '#080a09' },
  header:         { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)' },
  botAvatar:      { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(114,232,92,0.12)', borderWidth: 1.5, borderColor: 'rgba(114,232,92,0.3)', alignItems: 'center', justifyContent: 'center' },
  botName:        { color: '#eef2ee', fontSize: 15, fontWeight: '600' },
  botStatus:      { color: '#72e85c', fontSize: 11, marginTop: 2 },
  msgList:        { flex: 1 },
  msgRow:         { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  msgRowUser:     { flexDirection: 'row-reverse' },
  msgAvatar:      { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(114,232,92,0.10)', alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
  bubble:         { maxWidth: '78%', borderRadius: 18, padding: 12 },
  bubbleBot:      { backgroundColor: '#1d221d', borderBottomLeftRadius: 4 },
  bubbleUser:     { backgroundColor: '#72e85c', borderBottomRightRadius: 4 },
  bubbleTxt:      { color: '#eef2ee', fontSize: 14, lineHeight: 20 },
  bubbleTxtUser:  { color: '#080a09' },
  typingDots:     { color: '#7a8a7a', fontSize: 10, letterSpacing: 3 },
  quickScroll:    { maxHeight: 44, marginBottom: 8 },
  quickPill:      { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#1d221d', borderRadius: 100, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', justifyContent: 'center' },
  quickTxt:       { color: '#72e85c', fontSize: 12 },
  inputBar:       { flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.07)', backgroundColor: '#080a09' },
  input:          { flex: 1, backgroundColor: '#1d221d', borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10, color: '#eef2ee', fontSize: 14, maxHeight: 100, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  sendBtn:        { width: 42, height: 42, borderRadius: 21, backgroundColor: '#72e85c', alignItems: 'center', justifyContent: 'center' },
  sendBtnDisabled:{ backgroundColor: '#2e382e' },
  sendTxt:        { color: '#080a09', fontSize: 18, fontWeight: '700' },
});
