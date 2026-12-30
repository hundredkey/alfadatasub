import * as ImagePicker from 'expo-image-picker';
import { runWithoutAppLock } from '../../utils/appLockGuard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, KeyboardAvoidingView, Platform, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import apiClient from '../../api/client';
import { useAuthStore } from '../../store/useAuthStore';
import { useThemeStore } from '../../store/useThemeStore';


interface Message {
  id: string;
  message_id: string;
  user_id: string;
  replyby: string;
  reply: string;
  created_at: string;
  image_url: string | null;
}

export default function SupportChatScreen() {
  const router = useRouter();
  const { prefill } = useLocalSearchParams();
  const { user } = useAuthStore();
  const { primary, accent, isDarkMode, getColors, fonts: storeFonts } = useThemeStore();
  const fonts = storeFonts || {
    light: 'Outfit_300Light',
    regular: 'Outfit_400Regular',
    medium: 'Outfit_500Medium',
    semiBold: 'Outfit_600SemiBold',
    bold: 'Outfit_700Bold',
    extraBold: 'Outfit_800ExtraBold',
  };
  const colors = getColors();

  const [messages, setMessages] = useState<Message[]>([]);
  const [messageId, setMessageId] = useState<string | null>(null);
  const [inputText, setInputText] = useState((prefill as string) || '');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);

  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    initializeChat();
    // Poll for new messages every 15 seconds
    const interval = setInterval(() => {
      if (messageId) fetchMessages(messageId, false);
    }, 15000);
    return () => clearInterval(interval);
  }, [messageId]);

  const initializeChat = async () => {
    try {
      const idRes = await apiClient.get('/get-message-id');
      const id = String(idRes.data);
      if (id) {
        setMessageId(id);
        await fetchMessages(id, true);
      }
    } catch (err) {
      console.error('Chat init error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchMessages = async (id: string, initial: boolean) => {
    try {
      const res = await apiClient.get(`/messages/${id}`);
      if (Array.isArray(res.data)) {
        setMessages(res.data);
        if (initial) {
          setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 300);
        }
      }
    } catch (err) {
      console.error('Fetch messages error:', err);
    }
  };

  const pickImage = async () => {
    const permission = await runWithoutAppLock(() => ImagePicker.requestMediaLibraryPermissionsAsync());
    if (permission.status !== 'granted') {
      Alert.alert('Permission Required', 'Please allow media access to send images.');
      return;
    }

    const result = await runWithoutAppLock(() => ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8
    }));

    if (!result.canceled && result.assets[0]) {
      setImageUri(result.assets[0].uri);
    }
  };

  const handleSend = async () => {
    if ((!inputText.trim() && !imageUri) || !messageId) return;

    const textToSend = inputText.trim();
    setInputText('');
    const currentImageUri = imageUri;
    setImageUri(null); // Clear early for UX
    setIsSending(true);

    try {
      if (currentImageUri) {
        const formData = new FormData();
        if (textToSend) formData.append('replyContent', textToSend);

        const filename = currentImageUri.split('/').pop() ?? 'photo.jpg';
        const ext = filename.split('.').pop() ?? 'jpg';
        formData.append('image', {
          uri: currentImageUri,
          name: filename,
          type: `image/${ext}`,
        } as any);

        await apiClient.post(`/reply/${messageId}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      } else {
        await apiClient.post(`/reply/${messageId}`, {
          replyContent: textToSend
        });
      }

      await fetchMessages(messageId, false);
      flatListRef.current?.scrollToEnd({ animated: true });
    } catch (err) {
      console.error('Send message error:', err);
      Alert.alert('Error', 'Failed to send message.');
    } finally {
      setIsSending(false);
    }
  };

  const renderMessage = ({ item }: { item: Message }) => {
    const isMe = item.replyby !== 'ADMIN';

    return (
      <View style={[styles.messageBubbleContainer, isMe ? styles.myMessageContainer : styles.adminMessageContainer]}>
        {!isMe && (
          <View style={[styles.avatarSmall, { backgroundColor: primary }]}>
            <Ionicons name="headset" size={12} color="#FFF" />
          </View>
        )}
        <View style={[
          styles.messageBubble,
          isMe ? { backgroundColor: primary } : { backgroundColor: colors.surface, borderLeftWidth: 3, borderLeftColor: primary }
        ]}>
          <Text style={[styles.messageText, { color: isMe ? '#FFF' : colors.textPrimary, fontFamily: fonts.medium }]}>
            {item.reply}
          </Text>
          {item.image_url && (
            <Image source={{ uri: item.image_url }} style={styles.messageImage} resizeMode="contain" />
          )}
          <Text style={[styles.timestamp, { color: isMe ? 'rgba(255,255,255,0.7)' : colors.textSecondary, fontFamily: fonts.bold }]}>
            {typeof item?.created_at === 'string' ? ((item.created_at.split(/[ T]/)[1] || '').substring(0, 5)) : ''}
          </Text>
        </View>
      </View>
    );
  };

  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingBottom: Platform.OS === 'android' ? insets.bottom : 0 }}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.headerBg, borderBottomColor: colors.border }]}>

        <View style={styles.headerInfo}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary, fontFamily: fonts.extraBold }]}>Technical Support</Text>
          <View style={styles.statusRow}>
            <View style={[styles.statusDot, { backgroundColor: '#10B981' }]} />
            <Text style={[styles.statusText, { color: colors.textSecondary, fontFamily: fonts.semiBold }]}>Online</Text>
          </View>
        </View>
        <TouchableOpacity style={[styles.backBtn, { backgroundColor: colors.surface }]} onPress={() => messageId && fetchMessages(messageId, true)}>
          <Ionicons name="refresh" size={20} color={primary} />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 80 + insets.top}
      >
        <View style={styles.chatContainer}>
          {isLoading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator color={primary} size="large" />
              <Text style={[styles.loadingText, { color: colors.textSecondary, fontFamily: fonts.bold }]}>Initializing secure tunnel...</Text>
            </View>
          ) : (
            <FlatList
              ref={flatListRef}
              data={messages}
              keyExtractor={(item) => item.id}
              renderItem={renderMessage}
              contentContainerStyle={styles.listContent}
              onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
            />
          )}

          {/* Image Preview */}
          {imageUri && (
            <View style={{ paddingHorizontal: 16, paddingBottom: 8, flexDirection: 'row' }}>
              <View style={{ width: 80, height: 80, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
                <Image source={{ uri: imageUri }} style={{ width: '100%', height: '100%' }} />
                <TouchableOpacity
                  style={{ position: 'absolute', top: 4, right: 4, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 12 }}
                  onPress={() => setImageUri(null)}
                >
                  <Ionicons name="close-circle" size={24} color="#FFF" />
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Input Area */}
          <View style={[styles.inputWrapper, { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: Platform.OS === 'ios' ? insets.bottom + 16 : 16 }]}>
            <TouchableOpacity style={[styles.attachBtn, { backgroundColor: colors.inputBg }]} onPress={pickImage}>
              <Ionicons name="image-outline" size={22} color={primary} />
            </TouchableOpacity>
            <TextInput
              style={[styles.input, { backgroundColor: colors.inputBg, color: colors.textPrimary, fontFamily: fonts.bold }]}
              placeholder="Describe your issue..."
              placeholderTextColor={colors.textSecondary}
              value={inputText}
              onChangeText={setInputText}
              multiline
            />
            <TouchableOpacity
              style={[styles.sendBtn, { backgroundColor: (inputText.trim() || imageUri) ? primary : colors.border }]}
              onPress={handleSend}
              disabled={(!inputText.trim() && !imageUri) || isSending}
            >
              {isSending ? <ActivityIndicator color="#FFF" size="small" /> : <Ionicons name="send" size={20} color="#FFF" />}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 1 },
  backBtn: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  headerInfo: { flex: 1, marginLeft: 16 },
  headerTitle: { fontSize: 17, fontWeight: '800' },
  statusRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  statusDot: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
  statusText: { fontSize: 12, fontWeight: '600' },
  chatContainer: { flex: 1 },
  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  loadingText: { marginTop: 16, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  listContent: { padding: 20, paddingBottom: 40 },
  messageBubbleContainer: { flexDirection: 'row', marginBottom: 20, maxWidth: '85%' },
  myMessageContainer: { alignSelf: 'flex-end', justifyContent: 'flex-end' },
  adminMessageContainer: { alignSelf: 'flex-start' },
  avatarSmall: { width: 24, height: 24, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginRight: 8, alignSelf: 'flex-end' },
  messageBubble: { padding: 12, borderRadius: 18, elevation: 1, shadowColor: '#000', shadowOpacity: 0.02, shadowOffset: { width: 0, height: 1 }, shadowRadius: 4 },
  messageText: { fontSize: 15, fontWeight: '500', lineHeight: 22 },
  messageImage: { width: 200, height: 150, borderRadius: 12, marginTop: 8 },
  timestamp: { fontSize: 10, marginTop: 4, textAlign: 'right', fontWeight: '600' },
  inputWrapper: { padding: 16, borderTopWidth: 1, flexDirection: 'row', alignItems: 'center' },
  attachBtn: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  input: { flex: 1, minHeight: 44, maxHeight: 100, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10, fontSize: 15, fontWeight: '600' },
  sendBtn: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', marginLeft: 12 },
});
