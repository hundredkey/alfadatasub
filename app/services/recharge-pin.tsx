import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Image,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from "react-native";
import apiClient from "../../api/client";
import TransactionModal from "../../components/TransactionModal";
import { useAlertStore } from "../../store/useAlertStore";
import { useThemeStore } from "../../store/useThemeStore";

type Network = { id: string; name: string; color?: string };
type PinSize = { size: string; price: number; available?: string };

export default function RechargePinScreen() {
  const router = useRouter();
  const { primary, accent, isDarkMode, getColors } = useThemeStore();
  const colors = getColors();
  const { showAlert } = useAlertStore();

  const [network, setNetwork] = useState("MTN");
  const [pinSize, setPinSize] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [businessName, setBusinessName] = useState("");
  const [pin, setPin] = useState("");

  const [networks, setNetworks] = useState<Network[]>([]);
  const [pinSizes, setPinSizes] = useState<PinSize[]>([]);
  const [isFetchingNet, setIsFetchingNet] = useState(true);
  const [isFetchingSizes, setIsFetchingSizes] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showNetworkModal, setShowNetworkModal] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);

  const getNetworkLogo = (networkId: string) => {
    if (!networkId) return null;
    const lower = networkId.toLowerCase();
    if (lower.includes("mtn"))
      return require("../../assets/images/networks/mtn.png");
    if (lower.includes("glo"))
      return require("../../assets/images/networks/glo.png");
    if (lower.includes("airtel"))
      return require("../../assets/images/networks/airtel.png");
    if (lower.includes("9mobile"))
      return require("../../assets/images/networks/9mobile.png");
    return null;
  };

  useEffect(() => {
    fetchNetworks();
  }, []);

  useEffect(() => {
    if (network && typeof network === "string") fetchPinSizes();
  }, [network]);

  const fetchNetworks = async () => {
    try {
      const res = await apiClient.get("/get-airtime-networks");
      const data = Array.isArray(res.data?.data)
        ? res.data.data
        : Array.isArray(res.data)
          ? res.data
          : [];
      setNetworks(
        data.map((n: any) => ({
          id: String(n.network || n.id || (typeof n === "string" ? n : "")),
          name: String(n.name || n.network || (typeof n === "string" ? n : "")),
          color: n.color || n.network_color || null,
        })),
      );
      if (data.length > 0 && !network) {
        const first = data[0];
        setNetwork(
          String(
            first.network ||
              first.id ||
              (typeof first === "string" ? first : "MTN"),
          ),
        );
      }
    } catch (err) {
      setNetworks(
        ["MTN", "GLO", "AIRTEL", "9MOBILE"].map((n) => ({ id: n, name: n })),
      );
    } finally {
      setIsFetchingNet(false);
    }
  };

  const fetchPinSizes = async () => {
    setIsFetchingSizes(true);
    try {
      const res = await apiClient.get(
        `/get-pin-sizes?network=${network.toLowerCase()}`,
      );
      const data = Array.isArray(res.data?.data)
        ? res.data.data
        : Array.isArray(res.data)
          ? res.data
          : [];
      setPinSizes(
        data.map((s: any) => ({
          size: String(
            s.pinsize || s.size || s.value || (typeof s === "string" ? s : ""),
          ),
          price:
            parseFloat(s.price || s.amount || 0) ||
            parseInt(s.pinsize || s.size || s) ||
            0,
          available: s.available || "",
        })),
      );
      if (data.length > 0) {
        const firstSize = data[0];
        const initialSize = String(
          firstSize.pinsize ||
            firstSize.size ||
            firstSize.value ||
            (typeof firstSize === "string" ? firstSize : "100"),
        );
        setPinSize(initialSize);
      }
    } catch (err) {
      setPinSizes([
        { size: "100", price: 100 },
        { size: "200", price: 200 },
        { size: "500", price: 500 },
        { size: "1000", price: 1000 },
      ]);
    } finally {
      setIsFetchingSizes(false);
    }
  };

  const selectedSize = pinSizes.find((s) => s.size === pinSize);
  const totalAmount = selectedSize
    ? selectedSize.price * parseInt(quantity || "0", 10)
    : 0;

  const getCashback = (s: PinSize) => {
    const size = parseInt(s.size) || 0;
    const price = s.price || 0;
    const cb = size - price;
    return cb > 0 ? `₦${cb} Cashback` : null;
  };

  const handlePurchase = async (
    pinValue?: string,
    onResult?: (success: boolean, message?: string) => void,
  ) => {
    const finalPin = pinValue || pin;
    if (!finalPin) return;

    setIsLoading(true);
    try {
      const payload = {
        network,
        pinSize,
        amount: totalAmount,
        quantity: parseInt(quantity),
        businessName: businessName || "Name",
        pin: finalPin,
        service: "airtimepin",
      };

      const response = await apiClient.post("/purchase", payload);
      const apiData = response.data || {};
      const status = apiData.status?.toLowerCase();

      // If status is missing, it's a failure according to user requirements
      const isActuallySuccess =
        status === "success" ||
        status === "completed" ||
        status === "processing";

      if (!isActuallySuccess) {
        setIsLoading(false);
        setPin("");
        const msg = apiData.message || "Transaction could not be processed.";
        onResult?.(false, msg);
        showAlert({ title: "Transaction Failed", message: msg, type: "error" });
        return;
      }

      onResult?.(true, apiData.message);

      setIsLoading(false);
      setShowPinModal(false);

      router.push({
        pathname: "/pages/transaction-status",
        params: {
          ...apiData,
          status: apiData.status || "success",
          message:
            apiData.message || `${quantity} PIN(s) purchased successfully.`,
          amount: apiData.amount || totalAmount,
          service: apiData.service || "Recharge PIN",
        },
      } as any);
      // Reset form after successful transaction
      setPinSize('');
      setQuantity('1');
      setBusinessName('');
      setPin('');
    } catch (err: any) {
      setIsLoading(false);
      setPin("");
      const errorData = err.response?.data || {};
      const msg =
        errorData.message ||
        (err.message === "Network Error"
          ? "Network error. Please check your internet or check history to see if successful."
          : "An error occurred.");
      onResult?.(false, msg);
      showAlert({ title: "Failed", message: msg, type: "error" });
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* Network Selection Card */}
        <TouchableOpacity
          style={[styles.providerCard, { backgroundColor: colors.surface }]}
          onPress={() => setShowNetworkModal(true)}
        >
          <View style={styles.providerInfo}>
            <View
              style={[
                styles.logoWrap,
                { backgroundColor: colors.inputBg, overflow: "hidden" },
              ]}
            >
              {getNetworkLogo(network) ? (
                <Image
                  source={getNetworkLogo(network)}
                  style={{ width: "100%", height: "100%" }}
                  resizeMode="cover"
                />
              ) : (
                <Ionicons name="wifi" size={20} color={primary} />
              )}
            </View>
            <View>
              <Text
                style={[styles.providerName, { color: colors.textPrimary }]}
              >
                {network || "Select Network"}
              </Text>
              <Text
                style={[styles.providerSub, { color: colors.textSecondary }]}
              >
                Choose Service Provider
              </Text>
            </View>
          </View>
          <Ionicons
            name="chevron-down"
            size={20}
            color={colors.textSecondary}
          />
        </TouchableOpacity>

        {/* Pin Size selection Grid */}
        <View style={[styles.sectionCard, { backgroundColor: colors.surface }]}>
          <Text
            style={[
              styles.label,
              { color: colors.textSecondary, marginBottom: 16 },
            ]}
          >
            Select Pin Size
          </Text>
          <View style={styles.sizesGrid}>
            {isFetchingSizes ? (
              <View style={{ flex: 1, padding: 20, alignItems: "center" }}>
                <ActivityIndicator color={primary} />
              </View>
            ) : (
              pinSizes.map((s) => (
                <TouchableOpacity
                  key={s.size}
                  style={[
                    styles.sizeItem,
                    { backgroundColor: colors.inputBg },
                    pinSize === s.size && {
                      borderColor: primary,
                      borderWidth: 2,
                      backgroundColor: primary + "08",
                    },
                  ]}
                  onPress={() => setPinSize(s.size)}
                >
                  <Text style={[styles.gridAmt, { color: colors.textPrimary }]}>
                    ₦{s.size}
                  </Text>
                  {getCashback(s) ? (
                    <Text
                      style={[
                        styles.gridPay,
                        { color: "#059669", fontWeight: "800" },
                      ]}
                    >
                      {getCashback(s)}
                    </Text>
                  ) : (
                    <Text
                      style={[styles.gridPay, { color: colors.textSecondary }]}
                    >
                      Pay ₦{s.price}
                    </Text>
                  )}
                  {s.available && (
                    <Text
                      style={{
                        fontSize: 9,
                        color: colors.textSecondary,
                        marginTop: 4,
                        fontWeight: "700",
                      }}
                    >
                      {s.available.replace(/[()]/g, "")}
                    </Text>
                  )}
                </TouchableOpacity>
              ))
            )}
          </View>
        </View>

        {/* Quantity & Business Name Entry */}
        <View style={[styles.sectionCard, { backgroundColor: colors.surface }]}>
          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>
              Purchase Quantity
            </Text>
            <View style={styles.qtyContainer}>
              <TouchableOpacity
                style={[styles.qtyBtn, { backgroundColor: colors.inputBg }]}
                onPress={() =>
                  setQuantity((prev) =>
                    String(Math.max(1, parseInt(prev || "1") - 1)),
                  )
                }
              >
                <Ionicons name="remove" size={24} color={primary} />
              </TouchableOpacity>

              <TextInput
                style={[styles.qtyInput, { color: colors.textPrimary }]}
                placeholder="1"
                placeholderTextColor={colors.textSecondary}
                value={quantity}
                onChangeText={setQuantity}
                keyboardType="numeric"
                textAlign="center"
              />

              <TouchableOpacity
                style={[styles.qtyBtn, { backgroundColor: colors.inputBg }]}
                onPress={() =>
                  setQuantity((prev) => String(parseInt(prev || "0") + 1))
                }
              >
                <Ionicons name="add" size={24} color={primary} />
              </TouchableOpacity>
            </View>
          </View>

          <View
            style={[
              styles.divider,
              { backgroundColor: colors.border, marginVertical: 16 },
            ]}
          />

          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>
              Business Name (Printed on Card)
            </Text>
            <TextInput
              style={[styles.subInput, { color: colors.textPrimary }]}
              placeholder="Name"
              placeholderTextColor={colors.textSecondary}
              value={businessName}
              onChangeText={setBusinessName}
            />
          </View>
        </View>

        {/* Inline Total and Pay Button */}
        <View
          style={[
            styles.paymentCard,
            { backgroundColor: colors.surface, marginTop: 12 },
          ]}
        >
          <View style={styles.paymentRow}>
            <Text style={[styles.summaryAmount, { color: colors.textPrimary }]}>
              ₦{totalAmount.toLocaleString()}.00
            </Text>
            <TouchableOpacity
              onPress={() => setShowPinModal(true)}
              disabled={!network || !pinSize || !quantity}
              style={[
                styles.payBtnInline,
                {
                  backgroundColor:
                    !network || !pinSize || !quantity ? colors.border : primary,
                },
              ]}
            >
              <Text style={styles.payBtnText}>Pay Now</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      <TransactionModal
        visible={showPinModal}
        onClose={() => setShowPinModal(false)}
        onConfirm={handlePurchase}
        isLoading={isLoading}
        amount={totalAmount}
        title="Generate PINs"
        details={[
          { label: 'Service', value: 'Recharge PIN' },
          { label: 'Network', value: network },
          { label: 'Denomination', value: `₦${pinSize}` },
          { label: 'Quantity', value: quantity },
        ]}
      />

      {/* Network Selection Modal */}
      <Modal visible={showNetworkModal} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowNetworkModal(false)}
        >
          <View
            style={[styles.modalContent, { backgroundColor: colors.surface }]}
          >
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
              Select Network
            </Text>
            <ScrollView>
              {networks.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.modalItem,
                    { borderBottomColor: colors.border },
                  ]}
                  onPress={() => {
                    setNetwork(item.id);
                    setShowNetworkModal(false);
                  }}
                >
                  <View
                    style={[
                      styles.modalIcon,
                      { backgroundColor: primary + "15" },
                    ]}
                  >
                    {getNetworkLogo(item.id) ? (
                      <Image
                        source={getNetworkLogo(item.id)}
                        style={{ width: 24, height: 24, borderRadius: 12 }}
                      />
                    ) : (
                      <Ionicons name="wifi" size={18} color={primary} />
                    )}
                  </View>
                  <Text
                    style={[
                      styles.modalItemText,
                      { color: colors.textPrimary },
                    ]}
                  >
                    {item.name}
                  </Text>
                  {network === item.id && (
                    <Ionicons
                      name="checkmark-circle"
                      size={20}
                      color={primary}
                    />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 40 },
  providerCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderRadius: 18,
    marginBottom: 16,
  },
  providerInfo: { flexDirection: "row", alignItems: "center" },
  logoWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },
  providerName: { fontSize: 17, fontWeight: "800" },
  providerSub: { fontSize: 12, marginTop: 2 },
  sectionCard: { padding: 20, borderRadius: 24, marginBottom: 16 },
  label: { fontSize: 13, fontWeight: "700" },
  sizesGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  sizeItem: {
    width: "31%",
    paddingVertical: 16,
    alignItems: "center",
    borderRadius: 14,
  },
  gridAmt: { fontSize: 16, fontWeight: "900", marginBottom: 2 },
  gridPay: { fontSize: 10, fontWeight: "600" },
  inputGroup: {},
  qtyContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
  },
  qtyBtn: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  qtyInput: { flex: 1, fontSize: 24, fontWeight: "900" },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
  },
  mainInput: { flex: 1, fontSize: 26, fontWeight: "900" },
  subInput: { fontSize: 18, fontWeight: "700", marginTop: 8 },
  badge: {
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeTxt: { fontSize: 11, fontWeight: "800", color: "#64748B" },
  divider: { height: 1.5, opacity: 0.5 },
  paymentCard: { padding: 24, borderRadius: 28, marginTop: 8 },
  paymentRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  summaryAmount: { fontSize: 24, fontWeight: "900" },
  payBtnInline: {
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  payBtnText: { color: "#FFF", fontSize: 15, fontWeight: "800" },

  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: 24,
    maxHeight: "80%",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "900",
    marginBottom: 24,
    textAlign: "center",
  },
  modalItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  modalIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  modalItemText: { flex: 1, fontSize: 16, fontWeight: "700" },
});
