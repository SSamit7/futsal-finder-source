export type Area = {
  id: string;
  name: string;
  lat: number;
  lng: number;
};

export type SkillLevel = 'Any' | 'Beginner' | 'Intermediate' | 'Advanced';

export type RequestStatus = 'pending' | 'accepted' | 'declined' | 'cancelled';

export type ListingStatus = 'open' | 'closed';

export type JoinRequest = {
  id: string;
  listingId: string;
  userId: string;
  name: string;
  phone: string;
  message: string;
  status: RequestStatus;
  createdAt: string;
  updatedAt: string;
};

export type Listing = {
  id: string;
  hostId: string;
  hostName: string;
  hostPhone?: string;
  title: string;
  venue: string;
  areaId: string;
  areaName: string;
  lat: number;
  lng: number;
  date: string;
  startTime: string;
  endTime: string;
  playersNeeded: number;
  skillLevel: SkillLevel;
  feePerPlayer: number;
  notes: string;
  status: ListingStatus;
  createdAt: string;
};

export type ListingSummary = Listing & {
  distanceKm: number | null;
  acceptedCount: number;
  pendingCount: number;
  spotsLeft: number;
  myRequest: JoinRequest | null;
  isPast: boolean;
};

export type ListingDetail = Listing & {
  distanceKm: number | null;
  isPast: boolean;
  isHost: boolean;
};

export type ListingDetailResponse = {
  listing: ListingDetail;
  requests: JoinRequest[];
  acceptedCount: number;
  spotsLeft: number;
  myRequest: JoinRequest | null;
};

export type HostListing = ListingSummary & {
  requests: JoinRequest[];
};

export type MyRequestListing = {
  id: string;
  title: string;
  venue: string;
  areaName: string;
  date: string;
  startTime: string;
  endTime: string;
  hostId: string;
  hostName: string;
  hostPhone?: string;
  status: ListingStatus;
  feePerPlayer: number;
  isPast: boolean;
  acceptedCount: number;
  spotsLeft: number;
};

export type MyRequestItem = {
  request: JoinRequest;
  listing: MyRequestListing;
};

export type Profile = {
  userId: string;
  name: string;
  phone: string;
  areaId: string;
  areaName: string;
  lat: number;
  lng: number;
};

export type CreateListingInput = {
  hostId: string;
  hostName: string;
  hostPhone: string;
  title: string;
  venue: string;
  areaId: string;
  date: string;
  startTime: string;
  endTime: string;
  playersNeeded: number;
  skillLevel: SkillLevel;
  feePerPlayer: number;
  notes: string;
};
