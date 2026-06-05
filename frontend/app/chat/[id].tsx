import { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/src/api';
import { useAuth } from '@/src/auth';
import { colors, radii, spacing } from '@/src/theme';

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const listRef = useRef<FlatList>(null);

  const load = useCallback(async () => {
    try {
      const data = await api<any[]>(`/conversations/${encodeURIComponent(id!)}/messages`);
      setMessages(data);
    } catch { /* ignore */ }
  }, [id]);

  useEffect(() => { load(); const t = setInterval(load, 3000); return () => clearInterval(t); }, [load]);

  const send = async () => {
    const v = text.trim(); if (!v) return;
    setText('');
    try {
      const m = await api('/messages', { method: 'POST', body: { conversation_id: id, text: v } });
      setMessages((prev) => [...prev, m]);
    } catch { /* ignore */ }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity testID="back-button" onPress={() => router.back()} style={styles.back}><Ionicons name="chevron-back" size={24} color={colors.text} /></TouchableOpacity>
        <Text style={styles.title}>Chat</Text>
        <View style={{ width: 40 }} />
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={80}>
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(it) => it.id}
          contentContainerStyle={{ padding: spacing.md, gap: 6 }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          renderItem={({ item }) => {
            const mine = item.sender_id === user?.id;
            return (
              <View testID={`msg-${item.id}`} style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
                <Text style={[styles.bubbleText, mine && { color: '#fff' }]}>{item.text}</Text>
              </View>
            );
          }}
        />
        <View style={styles.inputBar}>
          <TextInput testID="chat-input" value={text} onChangeText={setText} placeholder="Type a message…" placeholderTextColor={colors.textMuted} style={styles.input} multiline />
          <TouchableOpacity testID="send-button" style={styles.sendBtn} onPress={send}>
            <Ionicons name="send" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', padding: spacing.sm, justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: '#fff' },
  back: { padding: spacing.sm },
  title: { fontSize: 17, fontWeight: '600', color: colors.text },
  bubble: { maxWidth: '78%', padding: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radii.md },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  theirs: { alignSelf: 'flex-start', backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderBottomLeftRadius: 4 },
  bubbleText: { color: colors.text, fontSize: 15, lineHeight: 20 },
  inputBar: { flexDirection: 'row', padding: spacing.sm, gap: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: '#fff', alignItems: 'flex-end' },
  input: { flex: 1, backgroundColor: colors.bgMuted, borderRadius: radii.lg, paddingHorizontal: spacing.md, paddingVertical: 10, maxHeight: 100, color: colors.text },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
