import React, { useState, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, SafeAreaView, StatusBar, TextInput, KeyboardAvoidingView, Platform,
} from 'react-native';

const QUICK_PROMPTS = [
  'How does GetPet work?',
  'How do I unlock a contact?',
  'Is this breeder verified?',
  'What breeds are available?',
  'How do subscriptions work?',
  'Is it safe to buy here?',
];

const BOT_REPLIES = {
  'How does GetPet work?': 'GetPet connects you with verified dog and cat breeders near you. Browse listings for free, then subscribe to unlock breeder contact details (phone & WhatsApp). We never handle the pet transaction — we just make the connection safe and easy! 🐾',
  'How do I unlock a contact?': 'Tap any listing you like, then tap the "🔓 Unlock" button at the bottom. You\'ll be taken to our subscription plans starting at just ₹199/month. Once subscribed, the breeder\'s phone, WhatsApp and exact location are revealed instantly!',
  'Is this breeder verified?': 'Great question! Verified breeders show a green ✓ Verified badge. They\'ve submitted a Government ID and pet photos/videos which are checked by our team. Unverified breeders can still list but won\'t have the badge.',
  'What breeds are available?': 'We have dogs and cats! Popular dog breeds include Golden Retrievers, Labradors, French Bulldogs, German Shepherds, Shih Tzus and more. For cats: Maine Coons, Persians, Ragdolls, and more. New litters are added daily! 🐕🐈',
  'How do subscriptions work?': 'Plans start at ₹199/month for 3 contacts, up to ₹1,999/month for unlimited. Each "contact" is one breeder unlock — you get their phone, WhatsApp and location. Contacts reset monthly. Once unlocked, a contact is yours permanently even if your plan lapses!',
  'Is it safe to buy here?': 'We take safety seriously! All breeders are ID-verified, listings are checked for stolen photos, and we show you safe meeting tips before every unlock. Always meet in a public place first, verify papers, and never transfer money before meeting. 🛡️',
};

const DEFAULT_REPLY = "Thanks for your question! I'm GetPet's AI support assistant. I can help you with how the app works, subscription plans, breeder verification, and more. Could you rephrase your question or choose one of the quick options above? 😊";

const INITIAL_MESSAGES = [
  {
    id: '0',
    from: 'bot',
    text: 'Hi! 👋 I\'m GetPet\'s AI support assistant. I can help you find your perfect pet, understand how the app works, or answer any questions. What would you like to know?',
    time: 'Just now',
  },
];

export default function AIChatScreen() {
  const [messages, setMessages] = useState(INITIAL_MESSAGES);
  const [input,    setInput]    = useState('');
  const [typing,   setTyping]   = useState(false);
  const scrollRef  = useRef(null);

  const sendMessage = (text) => {
    if (!text.trim()) return;
    const userMsg = {
      id:   Date.now().toString(),
      from: 'user',
      text: text.trim(),
      time: 'Just now',
    };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setTyping(true);
    setTimeout(() => {
      const reply = BOT_REPLIES[text.trim()] || DEFAULT_REPLY;
      const botMsg = {
        id:   (Date.now() + 1).toString(),
        from: 'bot',
        text: reply,
        time: 'Just now',
      };
      setMessages(prev => [...prev, botMsg]);
      setTyping(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }, 1000 + Math.random() * 600);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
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
          <Text style={s.botStatus}>🟢 Online · Replies instantly</Text>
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
