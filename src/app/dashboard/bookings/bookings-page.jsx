"use client";

import * as React from "react";
import { DataTablePagination, DataTableSearch, SortableHeader, useListParams } from "@/components/data-table";
import { apiDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import * as XLSX from "xlsx";
import { X } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { properties } from "../../../utils/property-type";
import { Badge } from "@/components/ui/badge";
import {
  Tabs,
  TabsContent,
  TabsListAdmin,
  TabsTriggerAdmin,
} from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import {
  CalendarIcon,
  Download,
  Filter,
  MoreHorizontal,
  Search,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { addDays, addMonths, differenceInDays, format } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { LIVE } from "@/lib/query-presets";
import { queryKeys } from "@/lib/query-keys";

// Added booking entry based on your provided details.
// const bookings = [
//   {
//     id: "booking_1",
//     guest: "Divya Yash",
//     property: "Listing for Goa",
//     checkIn: "24 March 2025",
//     checkOut: "28 March 2025",
//     total: "₹1,37,025",
//     status: "Confirmed",
//   },
// ];

const API_URL = process.env.NEXT_PUBLIC_API_BASE_URL;
const BOOKING_FILTERS = { q: "", status: "all", from: "", to: "" };
const isoDay = (d) => (d instanceof Date && !isNaN(d) ? format(d, "yyyy-MM-dd") : "");
const fromIso = (v) => { if (!v) return null; const d = new Date(`${v}T00:00:00`); return isNaN(d) ? null : d; };
// Stay dates are UTC midnights on the server. Show them as that calendar day
// in every time zone, and give the date picker the same day at local midnight.
const stayDay = (iso) => { const d = iso ? new Date(iso) : null; return d && !isNaN(d) ? d.toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "2-digit", year: "numeric" }) : "-"; };
const localDay = (iso) => fromIso(String(iso || "").slice(0, 10));
const personName = (p, fallback) => [p?.firstName, p?.lastName].filter(Boolean).join(" ") || fallback;
// SyncGuard attention reason "ota_conflict": which site reported the nights.
const OTA_LABELS = { AIRBNB: "Airbnb", BOOKING_COM: "Booking.com", AGODA: "Agoda", VRBO: "Vrbo", MAKE_MY_TRIP: "MakeMyTrip", GOIBIBO: "Goibibo", GENERIC_ICAL: "A connected calendar" };
const otaChannelLabel = (c) => OTA_LABELS[c] || "Another booking site";

export default function BookingsPage() {
  const router = useRouter();
  // page / size / sort / search / status tab / date range live in the URL (server-side contract)
  const list = useListParams({ defaultSort: "checkIn:asc", filters: BOOKING_FILTERS });
  const searchTerm = list.filters.q;
  const activeTab = list.filters.status;
  const [date, setDateState] = React.useState(() => ({
    from: fromIso(list.filters.from) || new Date(),
    to: fromIso(list.filters.to) || addMonths(new Date(), 1),
  }));
  const setDate = React.useCallback(
    (range) => {
      setDateState(range);
      if (range?.from && range?.to) list.setFilters({ from: isoDay(range.from), to: isoDay(range.to) });
    },
    [list],
  );
  const [modalDate, setModalDate] = React.useState({
    from: addMonths(new Date(), -1),
    to: new Date(),
  });
  const [errors, setErrors] = React.useState({});
  const [guestCount, setGuestCount] = React.useState("");
  const [adultCount, setAdultCount] = React.useState("");
  const [childrenCount, setChildrenCount] = React.useState("");
  const [propertyType, setPropertyType] = React.useState("");
  const [propertyTypeSearch, setPropertyTypeSearch] = React.useState("");
  const [modifyData, setModifyData] = React.useState({});
  const [selectedBookings, setSelectedBookings] = React.useState([]);
  // `loading` is only the export spinner now; the table's own loading state
  // comes from the query below (it used to be a fake 2 s timer).
  const [loading, setLoading] = React.useState(false);
  const [propertyList, setPropertyList] = React.useState([]);
  const [userEmail, setUserEmail] = React.useState();
  const [rejectDialogOpen, setRejectDialogOpen] = React.useState(false);
  const [modifyDialogOpen, setModifyDialogOpen] = React.useState(false);
  const [bookingId, setBookingId] = React.useState(null);
  const [catchData, setCatchData] = React.useState();
  const [mssg, setMssg] = React.useState(false);
  if (process.env.NEXT_PUBLIC_ENV === "dev") {
    console.log("cuy", catchData);
  }
  const submitModifyData = async () => {
    const getLocalData = await localStorage.getItem("token");
    const data = JSON.parse(getLocalData);

    const from = modalDate?.from
      ? apiDate(new Date(modalDate.from))
      : null;
    const to = modalDate?.to
      ? apiDate(new Date(modalDate.to))
      : null;
    if (process.env.NEXT_PUBLIC_ENV === "dev") {
      console.log("here", from);
    }
    if (data) {
      try {
        const query = new URLSearchParams({
          guest: String(guestCount), hostEmail: catchData?.hostId?.email || "", userEmail: catchData?.userId?.email || "",
          bookingId: String(bookingId), property: propertyType || "all", adults: String(adultCount), children: String(childrenCount || 0),
          from: from || "", to: to || "",
        });
        const response = await fetch(
          `${API_URL}/booking/admin-modify?${query}`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${data}`,
              "Content-Type": "application/json",
            },
          },
        );
        if (response.status === 401) {
          // Token expired or missing
          localStorage.removeItem("token");
          localStorage.removeItem("userId");
          router.push("/"); // redirect to login
          return false;
        }
        const result = await response.json().catch(() => null);
        if (!response.ok) {
          // the server says why (dates taken, the price would change, closed booking …)
          toast.error(result?.message || "The booking couldn't be changed. Please try again.", { duration: 10000 });
          return false;
        }
        toast.success(
          result?.notified === false
            ? "Booking changed, but the emails to the guest and host didn't go out. Please let them know."
            : "Booking changed. The guest, the host and the admins have been emailed the new details.",
        );
        await fetchData(bookingId);
        return true;
      } catch (error) {
        console.error(error);
        toast.error("We couldn't reach the server. Please check your connection and try again.");
      }
    }
    return false;
  };
  const [modifyBusy, setModifyBusy] = React.useState(false);
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (modifyBusy) return;
    const newErrors = {};

    if (!guestCount || Number(guestCount) < 1) {
      newErrors.guestCount = "Guest count must be at least 1";
    }
    if (Number(guestCount) > Number(catchData?.propertyId?.guests)) {
      newErrors.guestCount = `Guest count is max ${catchData?.propertyId?.guests}`;
    }

    if (!adultCount || Number(adultCount) < 1) {
      newErrors.adultCount = "At least 1 adult required";
    }

    if (Number(adultCount) + Number(childrenCount) !== Number(guestCount)) {
      newErrors.totalMismatch = "Adult + Children must be equal to Guest count";
    }
    if (!modalDate?.from || !modalDate?.to) {
      newErrors.dateMismatch = "Pick the new check-in and check-out dates.";
    } else if (differenceInDays(modalDate.to, modalDate.from) !== Number(catchData?.nights)) {
      // a different length changes the price, which the server refuses (no charge/refund flow here)
      newErrors.dateMismatch = `Keep the same number of nights (${catchData?.nights}). A different length changes the price, which can't be done here.`;
    }

    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;
    setModifyBusy(true);
    try {
      // the dialog stays open (with what was typed) if the server refuses
      if (await submitModifyData()) setModifyDialogOpen(false);
    } finally {
      setModifyBusy(false);
    }
  };

  if (process.env.NEXT_PUBLIC_ENV === "dev") {
    console.log("sup", catchData);
  }
  // Bookings are LIVE data: cached rows paint instantly and always
  // revalidate; filter/page changes keep the previous rows (dimmed) instead
  // of a skeleton. Modify/cancel invalidate adminBookingsAll after the 2xx.
  const queryClient = useQueryClient();
  const from = date?.from ? apiDate(date.from) : null;
  const to = date?.to ? apiDate(date.to) : null;
  const listQuery = React.useMemo(() => {
    const q = new URLSearchParams(list.apiParams);
    q.set("search", searchTerm);
    q.set("status", activeTab);
    q.set("from", from ?? "");
    q.set("to", to ?? "");
    return q.toString();
  }, [list.apiParams, searchTerm, activeTab, from, to]);
  const filters = listQuery;
  const {
    data: bookingsResult,
    isPending: bookingsPending,
    isPlaceholderData,
    isFetching,
  } = useQuery({
    queryKey: queryKeys.adminBookings(filters),
    queryFn: async () => {
      let token = null;
      try {
        const raw = localStorage.getItem("token");
        token = raw ? JSON.parse(raw) : null;
      } catch {
        token = null;
      }
      if (!token) return { data: [], total: 0, error: null };
      const response = await fetch(
        `${API_URL}/booking/admin/analytics-filter?${listQuery}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        },
      );
      const result = await response.json().catch(() => ({}));
      if (result?.error === "toDate") {
        return { data: [], total: 0, error: "toDate" };
      }
      if (!response.ok) {
        throw new Error(`Failed to fetch bookings (status: ${response.status})`);
      }
      return {
        data: Array.isArray(result?.data) ? result.data : [],
        total: result?.total ?? 0,
        error: null,
      };
    },
    ...LIVE,
    placeholderData: keepPreviousData,
  });
  const bookings = bookingsResult?.data ?? [];
  const count = bookingsResult?.total ?? 0;
  React.useEffect(() => {
    if (bookingsResult?.error === "toDate") {
      toast.error("Cannot select same date twice");
      setMssg(true);
    } else if (bookingsResult) {
      setMssg(false);
    }
  }, [bookingsResult]);
  const fetchData = async (changedBookingId) => {
    await queryClient.invalidateQueries({
      queryKey: queryKeys.adminBookingsAll,
    });
    queryClient.invalidateQueries({ queryKey: queryKeys.adminAttention });
    if (changedBookingId) {
      queryClient.invalidateQueries({
        queryKey: queryKeys.bookingById(changedBookingId),
      });
    }
  };

  // const fetchProperty = async (hostId) => {
  //   const getLocalData = await localStorage.getItem("token");
  //   const data = JSON.parse(getLocalData);

  //   if (data) {
  //     try {
  //       const response = await fetch(
  //         `${API_URL}/properties/id-and-name/${hostId}`,
  //         {
  //           method: "GET",
  //           headers: {
  //             Authorization: `Bearer ${data}`,
  //             "Content-Type": "application/json",
  //           },
  //         }
  //       );
  //       if (response.status === 401) {
  //         // Token expired or missing
  //         localStorage.removeItem("token");
  //         localStorage.removeItem("userId");
  //         router.push("/"); // redirect to login
  //         return;
  //       }
  //       const result = await response.json();
  //       setPropertyList(result.data);
  //     } catch (error) {
  //       console.error(error);
  //     }
  //   }
  // };

  // React.useEffect(() => {
  //   fetchProperty();
  // }, []);
  // React.useEffect(() => {
  //   const fetchData = async () => {
  //     try {
  //       const bookingData = await fetch(`${API_URL}/booking/`, {
  //         method: "GET",
  //         headers: {
  //           "Content-Type": "application/json",
  //         },
  //       });
  //       const result = await bookingData.json();
  //       for (let i in result.data) {
  //         setUserEmail(result.data[i].userId.email);
  //         const checkInDate = new Date(result.data[i].checkIn);
  //         const checkOutDate = new Date(result.data[i].checkOut);
  //         const monthNames = [
  //           "January",
  //           "February",
  //           "March",
  //           "April",
  //           "May",
  //           "June",
  //           "July",
  //           "August",
  //           "September",
  //           "October",
  //           "November",
  //           "December",
  //         ];

  //         const checkInYear = checkInDate.getFullYear();
  //         const checkOutYear = checkOutDate.getFullYear();
  //         const checkInMonth = checkInDate.getMonth();
  //         const checkOutMonth = checkOutDate.getMonth();
  //         const checkInMonthName = monthNames[checkInMonth]; // This will return "March"
  //         const checkOutMonthName = monthNames[checkOutMonth];
  //         const checkInDay = checkInDate.getDate();
  //         const checkOutDay = checkOutDate.getDate();
  //         const data = {
  //           checkIn: checkInDay + " " + checkInMonthName + " " + checkInYear,
  //           checkOut:
  //             checkOutDay + " " + checkOutMonthName + " " + checkOutYear,
  //           guest:
  //             result.data[i].hostId.firstName +
  //             " " +
  //             result.data[i].hostId.lastName,
  //           id: result.data[i]._id,
  //           property: result.data[i].propertyId.title,
  //           status: result.data[i].status,
  //           total: `₹ ${result.data[i].price}`,
  //         };

  //         bookings.push(data);
  //       }
  //       setBookings(bookings);
  //       return result;
  //     } catch (err) {
  //       console.error(err);
  //     }
  //   };
  //   fetchData();
  // }, []);

  // const filteredBookings = bookings.filter(
  //   (booking) =>
  //     (booking.guest.toLowerCase().includes(searchTerm.toLowerCase()) ||
  //       booking.property.toLowerCase().includes(searchTerm.toLowerCase())) &&
  //     (activeTab === "all" ||
  //       booking.status.toLowerCase() === activeTab.toLowerCase())
  // );

  const toggleBookingSelection = (id) => {
    setSelectedBookings((prev) =>
      prev.includes(id) ? prev.filter((b) => b !== id) : [...prev, id],
    );
  };

  // const sendConfirmationToUser = async (bookingId, userEmail) => {
  //   try {
  //     const response = await fetch(`${API_URL}/booking/host/confirm`, {
  //       method: "PATCH",
  //       headers: {
  //         "Content-Type": "application/json",
  //       },
  //       body: JSON.stringify({
  //         bookingId: bookingId,
  //         userEmail: userEmail,
  //       }),
  //     });
  //     // renderBookingTable();
  //     return response;
  //   } catch (err) {
  //     console.error(err);
  //   }
  // };
  if (process.env.NEXT_PUBLIC_ENV === "dev") {
    console.log("hsss", propertyType);
  }
  const sendRejectionToUser = async () => {
    try {
      if (process.env.NEXT_PUBLIC_ENV === "dev") {
        console.log("nn", bookingId);
      }
      const getLocalData = await localStorage.getItem("token");
      const data = JSON.parse(getLocalData);

      const response = await fetch(`${API_URL}/booking/admin/cancel`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${data}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          bookingId: bookingId,
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        // was "if (!response.status == 200)": always false, so every failure read as a success
        toast.error(result?.message || "We couldn't cancel this booking. Please try again.");
        return;
      }

      setBookingId(null);

      setRejectDialogOpen(false);
      const amount = result?.refund ? `₹${Number(result.refund.amount).toLocaleString("en-IN")}` : "";
      const refundStatus = result?.refund?.status;
      toast.success(
        result?.refundUnclear
          ? "Booking cancelled. The refund couldn't be confirmed yet; it shows in \"needs a decision\" until it is checked."
          : !result?.refund
            ? "Booking cancelled. Nothing to refund."
            : refundStatus === "processed"
              ? `Booking cancelled and ${amount} refunded to the guest.`
              : refundStatus === "pending"
                ? `Booking cancelled. The guest's refund of ${amount} was sent and the bank is processing it.`
                : refundStatus === "dismissed"
                  ? "Booking cancelled. Its refund was already recorded as paid another way."
                  : `Booking cancelled. The guest's refund of ${amount} is owed and being retried; it stays in "needs a decision" until it goes through.`,
        { duration: 9000 },
      );
      queryClient.invalidateQueries({ queryKey: queryKeys.adminAttention });
      fetchData(bookingId);
      return response;
    } catch (err) {
      console.error(err);
    }
  };

  // Operational queue (Batch S.1): paid bookings the server could not honour
  // as-is (dates taken during payment, or a captured amount that is not the
  // server quote). Money is never refunded automatically — someone here
  // decides. Same LIVE freshness as the table; cancelling via "Cancel" on
  // the row refunds and clears the item.
  const { data: attentionResult } = useQuery({
    queryKey: queryKeys.adminAttention,
    queryFn: async () => {
      let token = null;
      try {
        const raw = localStorage.getItem("token");
        token = raw ? JSON.parse(raw) : null;
      } catch {
        token = null;
      }
      if (!token) return [];
      const response = await fetch(`${API_URL}/booking/admin/attention`, {
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      });
      if (!response.ok) throw new Error(`Failed to fetch the attention queue (status: ${response.status})`);
      const result = await response.json().catch(() => ({}));
      return Array.isArray(result?.data) ? result.data : [];
    },
    ...LIVE,
  });
  const attentionItems = attentionResult ?? [];
  // Refunds owed: retry one now, or record that it was paid another way
  // (the server audits it and stops the retries).
  const [refundBusy, setRefundBusy] = React.useState(null);
  const [settleFor, setSettleFor] = React.useState(null);
  const [settleNote, setSettleNote] = React.useState("");
  const resolveRefund = async (bookingId, resolution, note) => {
    setRefundBusy(bookingId);
    try {
      const token = JSON.parse(localStorage.getItem("token") || "null");
      const response = await fetch(`${API_URL}/booking/admin/attention/resolve`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, resolution, ...(note ? { note } : {}) }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        toast.error(result?.message || "That didn't go through. Please try again.");
        return;
      }
      const statuses = (result?.refunds ?? []).map((r) => r?.status);
      const sent = statuses.length > 0 && statuses.every((s) => s === "processed" || s === "pending");
      const say = resolution === "refund_settled"
        ? "Recorded as refunded. The retries have stopped."
        : !statuses.length
          ? "Nothing was owed any more."
          : sent
            ? statuses.every((s) => s === "processed") ? "Refund sent." : "Refund sent. The bank is processing it."
            : "Razorpay still refused the refund. It stays owed and will be retried.";
      (sent || resolution === "refund_settled" || !statuses.length ? toast.success : toast.error)(say);
      setSettleFor(null);
      setSettleNote("");
      queryClient.invalidateQueries({ queryKey: queryKeys.adminAttention });
    } catch {
      toast.error("We couldn't reach the server. Please check your connection and try again.");
    } finally {
      setRefundBusy(null);
    }
  };

  const renderBookingTable = (bookings) => {
    if (bookingsPending) {
      // Skeleton UI for the table structure
      return (
        <div className="space-y-2">
          <div className="h-8 bg-gray-200 rounded animate-pulse" />
          <div className="h-8 bg-gray-200 rounded animate-pulse" />
          <div className="h-8 bg-gray-200 rounded animate-pulse" />
        </div>
      );
    }

    // if (!loading && bookings?.length == 0 && date.from && date.to) {
    //   if (date.from.toLocaleDateString() != date.to.toLocaleDateString()) {
    //     return (
    //       <div className="py-10 text-center">
    //         <h3 className="text-lg font-medium text-gray-900">
    //           No bookings found.
    //         </h3>
    //         <p className="mt-2 text-sm text-gray-500">
    //           Looks like you haven't received any bookings yet.
    //         </p>
    //       </div>
    //     );
    //   }
    // }
    const StatusPill = ({ status }) => {
      const getStatusColor = (status) => {
        switch (status) {
          case "confirmed":
            return "bg-green-100 text-green-800";
          case "rejected":
            return "bg-red-100 text-red-800";
          case "cancelled":
            return "bg-orange-100 text-orange-800";

          default:
            return "bg-gray-100 text-gray-800";
        }
      };

      return (
        <span
          className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusColor(status)}`}
        >
          {status === "processing"
            ? "Pending"
            : status?.charAt(0).toUpperCase() + status?.slice(1)}
        </span>
      );
    };
    const handleModal = (booking) => {
      setRejectDialogOpen(true);
      setBookingId(booking._id);
    };

    const handleModifyModal = (booking) => {
      if (process.env.NEXT_PUBLIC_ENV === "dev") {
        console.log("what sd is", booking?.hostId?._id);
      }
      // fetchProperty was removed long ago but this call stayed behind, so
      // "Modify" threw a ReferenceError and the dialog never opened.
      // Starts from the booking as it is (nothing typed for another booking carries over).
      const adults = Number(booking?.adults) || 1;
      const children = Number(booking?.children) || 0;
      setErrors({});
      setPropertyType("all");
      setPropertyTypeSearch("");
      setAdultCount(String(adults));
      setChildrenCount(String(children));
      setGuestCount(String(adults + children));
      setBookingId(booking._id);
      setCatchData(booking);
      setModalDate({ from: localDay(booking?.checkIn), to: localDay(booking?.checkOut) });
      setModifyDialogOpen(true);
    };
    function checkLength(value) {
      if (value?.length > 15) {
        return value.substring(0, 15) + "…";
      }
      return value;
    }
    return (
      <>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[50px]">
                {/* <Checkbox
                checked={selectedBookings?.length === bookings?.length}
                onCheckedChange={(checked) => {
                  if (checked) {
                    setSelectedBookings(bookings.map((b) => b.id));
                  } else {
                    setSelectedBookings([]);
                  }
                }}
              /> */}
              </TableHead>
              <TableHead className="w-[180px]">
                <SortableHeader label="Guest" sortKey="guest" sort={list} onSort={list.toggleSort} />
              </TableHead>
              <TableHead className="w-[180px]">
                <SortableHeader label="Property" sortKey="title" sort={list} onSort={list.toggleSort} />
              </TableHead>
              <TableHead>
                <SortableHeader label="Check-in" sortKey="checkIn" sort={list} onSort={list.toggleSort} />
              </TableHead>
              <TableHead>
                <SortableHeader label="Check-out" sortKey="checkOut" sort={list} onSort={list.toggleSort} />
              </TableHead>
              <TableHead>
                <SortableHeader label="Total" sortKey="price" sort={list} onSort={list.toggleSort} />
              </TableHead>
              <TableHead>
                <SortableHeader label="Status" sortKey="status" sort={list} onSort={list.toggleSort} />
              </TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody
            className={
              isPlaceholderData || isFetching
                ? "opacity-60 transition-opacity"
                : "transition-opacity"
            }
          >
            {bookings?.map((booking) => (
              <TableRow key={booking._id} data-testid="booking-row">
                <TableCell>
                  <Checkbox
                    aria-label="Select booking"
                    checked={selectedBookings.includes(booking._id)}
                    onCheckedChange={() => toggleBookingSelection(booking._id)}
                  />
                </TableCell>
                <TableCell className="font-medium">
                  <span title={personName(booking?.userId, "Deleted account")}>
                    {checkLength(personName(booking?.userId, "Deleted account"))}
                  </span>
                </TableCell>
                <TableCell>
                  <span title={booking?.propertyId?.title || "Deleted listing"}>
                    {checkLength(booking?.propertyId?.title || "Deleted listing")}
                  </span>
                </TableCell>
                <TableCell>{stayDay(booking?.checkIn)}</TableCell>
                <TableCell>{stayDay(booking?.checkOut)}</TableCell>
                <TableCell>{booking?.price}</TableCell>
                <TableCell>
                  <StatusPill status={booking?.status} />
                  {booking?.needsAttention && (
                    <span
                      className="ml-2 inline-flex items-center rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800"
                      title={
                        booking.needsAttention === "amount_mismatch"
                          ? "Captured amount differs from the server quote"
                          : booking.needsAttention === "ota_conflict"
                            ? "Another booking site reports these nights booked too (calendar sync)"
                            : "Dates were taken before the payment completed"
                      }
                    >
                      Needs attention
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" className="h-8 w-8 p-0">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onClick={() =>
                          router.push(
                            `/dashboard/booking-details?booking=${booking._id}`,
                          )
                        }
                      >
                        View details
                      </DropdownMenuItem>
                      {/* <DropdownMenuItem>Modify booking</DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => {
                        sendConfirmationToUser(booking.id, userEmail);
                      }}
                    >
                      Send message
                    </DropdownMenuItem> */}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className=""
                        onClick={() => {
                          handleModifyModal(booking);
                        }}
                      >
                        Modify
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      {booking.status != "rejected" &&
                      booking.status != "cancelled" ? (
                        <DropdownMenuItem
                          className="text-red-600"
                          onClick={() => {
                            handleModal(booking);
                          }}
                        >
                          Cancel booking
                        </DropdownMenuItem>
                      ) : null}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {bookings && bookings?.length === 0 && !bookingsPending && (
          <div className="text-center py-10 text-gray-500 font-medium" data-testid="table-empty">
            {date?.from && !date?.to && (
              <>Cannot select single date. Reselect the date range.</>
            )}

            {date?.from && date?.to && (
              <>
                No bookings match these filters and dates.
                {list.isDirty ? (
                  <Button type="button" variant="link" size="sm" className="ml-1 text-primaryGreen" onClick={list.reset}>
                    Clear filters
                  </Button>
                ) : null}
              </>
            )}
          </div>
        )}
        <div className="text-center py-10 text-gray-500 font-medium">
          {mssg ? <>Cannot select same date. Reselect the date range.</> : null}
        </div>
        <DataTablePagination
          page={list.page}
          pageSize={list.pageSize}
          total={count}
          onPageChange={list.setPage}
          onPageSizeChange={list.setPageSize}
          isLoading={isFetching}
          itemLabel="bookings"
        />
      </>
    );
  };
  const [cancelBusy, setCancelBusy] = React.useState(false);
  const sendData = async () => {
    if (cancelBusy) return;
    setCancelBusy(true);
    try {
      await sendRejectionToUser();
    } finally {
      setCancelBusy(false);
    }
  };

  const onGetExporProduct = async (title, worksheetname) => {
    try {
      setLoading(true);

      // Check if the action result contains data and if it's an array
      if (bookings && Array.isArray(bookings)) {
        const dataToExport = bookings?.map((pro) => ({
          booking_id: pro?._id,
          // the guest (this column used to hold the host's name and id)
          user_name: personName(pro?.userId, ""),
          user_id: pro?.userId?._id,
          host_name: personName(pro?.hostId, ""),
          checkin: String(pro?.checkIn || "").slice(0, 10),
          checkout: String(pro?.checkOut || "").slice(0, 10),
          amount_paid: pro?.price,
          nights: pro?.nights,
          guests: pro?.guests,
          adults: pro?.adults,
          children: pro?.children,
          status: pro?.status,
        }));

        // Create Excel workbook and worksheet
        const workbook = XLSX.utils.book_new();
        const worksheet = XLSX.utils?.json_to_sheet(dataToExport);
        XLSX.utils.book_append_sheet(workbook, worksheet, `${worksheetname}`);
        // Save the workbook as an Excel file
        XLSX.writeFile(workbook, `${title}.xlsx`);

        if (process.env.NEXT_PUBLIC_ENV === "dev") {
          console.log(`Exported data to ${title}.xlsx`);
        }
        setLoading(false);
      } else {
        setLoading(false);

        if (process.env.NEXT_PUBLIC_ENV === "dev") {
          console.log("#==================Export Error");
        }
      }
    } catch (error) {
      setLoading(false);

      if (process.env.NEXT_PUBLIC_ENV === "dev") {
        console.log("#==================Export Error", error.message);
      }
    }
  };
  const exportCheckinDate =
    date?.from &&
    date.from.toLocaleString("en-US", {
      month: "2-digit",
      day: "2-digit",
      year: "numeric",
    });
  const arrayCheckinDate = date?.from && exportCheckinDate.split("/");
  const exportCheckoutDate =
    date?.to &&
    date.to.toLocaleString("en-US", {
      month: "2-digit",
      day: "2-digit",
      year: "numeric",
    });
  const arrayCheckoutDate = date?.to && exportCheckoutDate.split("/");

  return (
    <div className="flex-1 space-y-4 px-8 pt-8 pb-24 md:p-8 md:pt-6 bg-gray-200 min-h-screen">
      {modifyDialogOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="flex justify-between items-center p-6 border-b">
              <h2 className="text-xl font-semibold text-gray-900">
                Modify Booking
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setModifyDialogOpen(false)}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <form className="p-6 space-y-6" onSubmit={(e) => handleSubmit(e)}>
              <div>
                <label className="block text-sm font-medium text-gray-700  mb-3">
                  Change Property
                </label>
                <Select value={propertyType} onValueChange={setPropertyType}>
                  <SelectTrigger className="w-full mb-4 box-border bg-white">
                    <SelectValue placeholder="Property Type" />
                  </SelectTrigger>
                  <SelectContent className="w-full md:max-h-[200px] max-w-[calc(100vw-2rem)] bg-white ">
                    <div className="overflow-x-scroll">
                      <div className="py-2 px-1">
                        <Input
                          placeholder="Search Property Type..."
                          value={propertyTypeSearch}
                          onChange={(e) =>
                            setPropertyTypeSearch(e.target.value)
                          }
                          className="w-full"
                          onKeyDown={(e) => e.stopPropagation()}
                        />
                      </div>

                      <SelectItem value="all" selected>
                        Default
                      </SelectItem>
                      {propertyList
                        .filter((item) =>
                          item?.title
                            ?.toLowerCase()
                            ?.includes(propertyTypeSearch.toLowerCase()),
                        )
                        .map((item) => (
                          <SelectItem value={item?._id}>
                            {item?.title}
                          </SelectItem>
                        ))}
                    </div>
                  </SelectContent>
                </Select>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Guest Count (max : {catchData?.propertyId?.guests})
                </label>
                <Input
                  id="guestCount"
                  className={`bg-white mb-1 border ${
                    errors.guestCount ? "border-red-500" : "border-gray-300"
                  }`}
                  placeholder="Enter guest count..."
                  value={guestCount}
                  type="number"
                  onChange={(e) => setGuestCount(e.target.value)}
                />
                {errors.guestCount && (
                  <p className="text-red-500 text-sm">{errors.guestCount}</p>
                )}
                <div className="py-4">
                  <div className={`flex  ${errors.totalMismatch}`}>
                    <div className="pr-4">
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Adult Count
                      </label>
                      <Input
                        id="adultCount"
                        className={`bg-white mb-1 border ${
                          errors.adultCount || errors.totalMismatch
                            ? "border-red-500"
                            : "border-gray-300"
                        }`}
                        placeholder="Enter adult count..."
                        value={adultCount}
                        type="number"
                        onChange={(e) => setAdultCount(e.target.value)}
                      />
                      {errors.adultCount && (
                        <p className="text-red-500 text-sm">
                          {errors.adultCount}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Children Count
                      </label>
                      <Input
                        id="childrenCount"
                        className={`bg-white mb-1 border ${
                          errors.totalMismatch
                            ? "border-red-500"
                            : "border-gray-300"
                        }`}
                        placeholder="Enter children count..."
                        value={childrenCount}
                        type="number"
                        onChange={(e) => setChildrenCount(e.target.value)}
                      />
                    </div>
                  </div>
                  {errors.totalMismatch && (
                    <p className="text-red-500 text-sm">
                      {errors.totalMismatch}
                    </p>
                  )}
                </div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Change Date
                </label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant={"outline"}
                      className={`w-full justify-start text-left font-normal ${
                        !modalDate && "text-muted-foreground"
                      }`}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {modalDate?.from ? (
                        modalDate?.to ? (
                          <>
                            {format(new Date(modalDate?.from), "LLL dd, y")} -{" "}
                            {format(new Date(modalDate?.to), "LLL dd, y")}
                          </>
                        ) : (
                          format(modalDate?.from, "LLL dd, y")
                        )
                      ) : (
                        <span>Pick a date</span>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      initialFocus
                      mode="range"
                      defaultMonth={modalDate?.from}
                      selected={modalDate}
                      onSelect={setModalDate}
                      numberOfMonths={1}
                    />
                  </PopoverContent>
                  {errors.dateMismatch && (
                    <p className="text-red-500 text-sm">
                      {errors.dateMismatch}
                    </p>
                  )}
                </Popover>
                <div className="flex mt-8 justify-end">
                  <Button
                    type="submit"
                    disabled={modifyBusy}
                    className="bg-primaryGreen text-white hover:bg-brightGreen rounded-md"
                  >
                    {modifyBusy ? "Saving…" : "Confirm"}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
      {attentionItems.length > 0 && (
        <div
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-900"
        >
          <p className="font-semibold">
            {attentionItems.length === 1
              ? "1 booking needs a decision"
              : `${attentionItems.length} bookings need a decision`}
          </p>
          <ul className="mt-2 space-y-2">
            {attentionItems.map((item) => (
              <li key={item._id}>
                <button
                  type="button"
                  className="underline underline-offset-2"
                  onClick={() =>
                    router.push(`/dashboard/booking-details?booking=${item._id}`)
                  }
                >
                  {item?.propertyId?.title ?? "Listing"} —{" "}
                  {item?.userId?.firstName ?? "guest"},{" "}
                  {stayDay(item?.checkIn)}
                </button>
                {item.needsAttention ? (
                  <span className="ml-2 text-red-700">
                    {item.needsAttention === "amount_mismatch"
                      ? `captured ${(item?.attentionDetails?.capturedPaise ?? 0) / 100} vs quote ${(item?.attentionDetails?.expectedPaise ?? 0) / 100}`
                      : item.needsAttention === "ota_conflict"
                        ? `${otaChannelLabel(item?.attentionDetails?.channel)} also shows these nights booked${item?.attentionDetails?.possibleEcho ? " (may be a mirror — check)" : ""}`
                        : "dates taken during payment"}
                  </span>
                ) : null}
                {(item.refundOwed ?? []).map((r) => (
                  <span key={r.paymentRowId} className="ml-2 block text-red-700 sm:inline">
                    {r.status === "pending" ? (
                      // sent to the bank a week ago and still not confirmed: nothing to retry here
                      <>refund of ₹{((r.amountPaise ?? 0) / 100).toLocaleString("en-IN")} sent, not confirmed by the bank after 7 days · check payment {r.paymentId} in Razorpay</>
                    ) : (
                      <>
                        refund of ₹{((r.amountPaise ?? 0) / 100).toLocaleString("en-IN")} owed
                        {r.attempts ? ` · ${r.attempts} failed attempt${r.attempts === 1 ? "" : "s"}` : ""}
                        {r.lastError ? ` · ${r.lastError}` : ""}
                      </>
                    )}
                  </span>
                ))}
                {(item.refundOwed ?? []).some((r) => r.status !== "pending") ? (
                  <span className="mt-1 flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="min-h-[36px]"
                      disabled={refundBusy === item._id}
                      onClick={() => resolveRefund(item._id, "refund_retry")}
                    >
                      Retry refund now
                    </Button>
                    {settleFor === item._id ? (
                      <>
                        <label className="sr-only" htmlFor={`settle-note-${item._id}`}>
                          How was it refunded?
                        </label>
                        <Input
                          id={`settle-note-${item._id}`}
                          value={settleNote}
                          onChange={(e) => setSettleNote(e.target.value)}
                          placeholder="How was it refunded? (e.g. bank transfer, UTR …)"
                          className="h-9 w-full max-w-xs bg-white"
                        />
                        <Button
                          type="button"
                          size="sm"
                          className="min-h-[36px]"
                          disabled={!settleNote.trim() || refundBusy === item._id}
                          onClick={() => resolveRefund(item._id, "refund_settled", settleNote.trim())}
                        >
                          Mark settled
                        </Button>
                      </>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="min-h-[36px] text-red-800"
                        onClick={() => {
                          setSettleFor(item._id);
                          setSettleNote("");
                        }}
                      >
                        Refunded another way…
                      </Button>
                    )}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-red-800">
            Refunds owed are retried automatically until they go through. For
            the other items, either cancel the booking from its row (the guest
            gets a full refund), or, once its dates are free, ask the tech team
            to keep it.
          </p>
        </div>
      )}
      <div className="md:flex md:flex-wrap items-center justify-between gap-x-4 space-y-2">
        <h2 className="text-3xl font-semibold font-bricolage tracking-tight">
          Bookings
        </h2>
        {/* Title + controls wrap instead of overflowing the ~497px column at
            768–1023 (fixed 256px sidebar), which made the whole page scroll
            sideways and pushed Export off-screen. */}
        <div className="md:flex md:flex-wrap items-center md:gap-2">
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant={"outline"}
                className={`w-full md:w-[280px] justify-start text-left font-normal ${
                  !date && "text-muted-foreground"
                }`}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {date?.from ? (
                  date.to ? (
                    <>
                      {format(date.from, "LLL dd, y")} -{" "}
                      {format(date.to, "LLL dd, y")}
                    </>
                  ) : (
                    format(date.from, "LLL dd, y")
                  )
                ) : (
                  <span>Pick a date</span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                initialFocus
                mode="range"
                defaultMonth={date?.from}
                selected={date}
                // onSelect={setDate}
                onSelect={(range) => {
                  // if (
                  //   range.to.toLocaleDateString() ==
                  //   range.from.toLocaleDateString()
                  // )
                  //   toast.error("Select two dates for date range");
                  if (!range?.from) {
                    // 👇 fallback when user deselects
                    toast.error("Cannot select date twice");
                    return;
                  }
                  if (!range?.to) {
                    toast.error("Select two dates for date range");
                  }

                  // Normal value
                  setDate(range);
                }}
                numberOfMonths={2}
              />
            </PopoverContent>
          </Popover>
          <Button
            className="mt-4 md:mt-0 w-full md:w-auto bg-primaryGreen text-white hover:bg-brightGreen rounded-md"
            onClick={() => {
              if (!date?.from || !date?.to) {
                toast.error("Select both dates on calendar before export");
              } else {
                onGetExporProduct(
                  `All_Booking_${arrayCheckinDate[0]}${arrayCheckinDate[1]}${arrayCheckinDate[2]}_${arrayCheckoutDate[0]}${arrayCheckoutDate[1]}${arrayCheckoutDate[2]}`,
                  "All_BookingExport",
                );
              }
            }}
          >
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel this booking?</DialogTitle>
            <DialogDescription>
              Anything the guest paid is refunded in full, the nights open up
              again, and the guest and host are emailed. This can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setRejectDialogOpen(false)}
            >
              Keep booking
            </Button>
            <Button variant="destructive" disabled={cancelBusy} onClick={sendData}>
              {cancelBusy ? "Cancelling…" : "Yes, cancel booking"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="flex-1">
        <Label htmlFor="search" className="sr-only">
          Search reservations
        </Label>
        <div className="flex flex-col gap-2 md:flex-row md:items-center">
          <DataTableSearch
            value={searchTerm}
            onChange={(v) => list.setFilter("q", v)}
            placeholder="Search by guest name or property..."
            className="bg-white rounded-md"
          />
          {list.isDirty ? (
            <Button variant="ghost" size="sm" className="h-9" onClick={list.reset} data-testid="table-reset">
              <X className="mr-1 h-4 w-4" aria-hidden="true" />
              Reset
            </Button>
          ) : null}
          <span className="text-sm text-muted-foreground md:ml-auto" data-testid="table-count">
            {bookingsPending ? "" : `${count} ${count === 1 ? "booking" : "bookings"}`}
          </span>
        </div>
      </div>
      <Tabs
        value={activeTab}
        className="space-y-4"
        onValueChange={(v) => list.setFilter("status", v)}
      >
        <TabsListAdmin className="flex flex-col md:flex-row">
          <TabsTriggerAdmin value="all" data-testid="tab-all">All</TabsTriggerAdmin>
          <TabsTriggerAdmin value="confirmed">Confirmed</TabsTriggerAdmin>
          <TabsTriggerAdmin value="pending" data-testid="tab-pending">Pending</TabsTriggerAdmin>
          <TabsTriggerAdmin value="rejected">Rejected</TabsTriggerAdmin>
          <TabsTriggerAdmin value="cancelled">Cancelled</TabsTriggerAdmin>
        </TabsListAdmin>
        {/* <div className="flex items-center space-x-2">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground bg-white rounded-md" />
              <Input
                placeholder="Search bookings"
                className="pl-8 bg-white rounded-md"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                <Filter className="mr-2 h-4 w-4" />
                Filter
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-[200px]">
              <DropdownMenuLabel>Filter by</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuCheckboxItem>Check-in Date</DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem>
                Check-out Date
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem>Total Amount</DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem>Property Type</DropdownMenuCheckboxItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div> */}
        <TabsContent value="all" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>All Bookings</CardTitle>
              <CardDescription>
                Manage and view details of all bookings
              </CardDescription>
            </CardHeader>
            <CardContent>{renderBookingTable(bookings)}</CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="confirmed" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Confirmed Bookings</CardTitle>
              <CardDescription>
                View and manage all confirmed bookings
              </CardDescription>
            </CardHeader>
            <CardContent>{renderBookingTable(bookings)}</CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="pending" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Pending Bookings</CardTitle>
              <CardDescription>
                Review and process pending bookings
              </CardDescription>
            </CardHeader>
            <CardContent>{renderBookingTable(bookings)}</CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="rejected" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Rejected Bookings</CardTitle>
              <CardDescription>
                View details of completed bookings
              </CardDescription>
            </CardHeader>
            <CardContent>{renderBookingTable(bookings)}</CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="cancelled" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Cancelled Bookings</CardTitle>
              <CardDescription>
                Review cancelled bookings and manage refunds
              </CardDescription>
            </CardHeader>
            <CardContent>{renderBookingTable(bookings)}</CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
