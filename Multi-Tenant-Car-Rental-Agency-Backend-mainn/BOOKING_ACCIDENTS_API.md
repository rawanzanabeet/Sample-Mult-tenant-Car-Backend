# **Booking Accident Management API Documentation**

## **Base URLs**
- **Customer Routes**: `/api/customer/bookings/:bookingId/accidents`
- **Business Routes**: `/api/business/bookings/:bookingId/accidents`

All endpoints require Bearer token authentication.

---

## **1. Report an Accident**

### **Endpoint**
```
POST /api/customer/bookings/:bookingId/accidents
POST /api/business/bookings/:bookingId/accidents
```

### **Authorization**
```
Authorization: Bearer {token}
```

### **Request Body** (multipart/form-data)
```typescript
{
  description: string;          // Required - Description of the accident
  locationLat?: number;          // Optional - Latitude (decimal)
  locationLong?: number;         // Optional - Longitude (decimal)
  assignedTo?: number;           // Optional - User ID (operations staff) to assign ticket
  photos?: File[];               // Optional - Array of image files (max 10)
                                 // Allowed: JPEG, JPG, PNG, GIF, WebP
                                 // Max size: 100MB per file
  videos?: File[];               // Optional - Array of video files (max 10)
                                 // Allowed: MP4, MPEG, MOV, AVI, WebM
                                 // Max size: 100MB per file
}
```

### **Success Response** (201 Created)
```json
{
  "success": true,
  "message": "Accident reported successfully. Maintenance ticket created.",
  "data": {
    "id": 1,
    "booking_id": 123,
    "tenant_id": "625e98eb-f6e3-4c42-9623-d1234e0dc5e5",
    "car_id": 45,
    "branch_id": 12,
    "reported_by": 67,
    "location_lat": "40.71277500",
    "location_long": "-74.00597300",
    "description": "Minor collision at intersection",
    "photos": [
      "https://storageaccount.blob.core.windows.net/accident-media/tenant-id/1/photos/1739123456789-image1.jpg",
      "https://storageaccount.blob.core.windows.net/accident-media/tenant-id/1/photos/1739123456790-image2.jpg"
    ],
    "videos": [
      "https://storageaccount.blob.core.windows.net/accident-media/tenant-id/1/videos/1739123456791-video1.mp4"
    ],
    "maintenance_ticket_id": 89,
    "created_at": "2026-02-11T10:30:00.000Z",
    "updated_at": "2026-02-11T10:30:00.000Z",
    "booking": {
      "id": 123,
      "customer_id": 67,
      "status": "active",
      // ... other booking fields
    },
    "car": {
      "id": 45,
      "make": "Toyota",
      "model": "Camry",
      "license_plate": "ABC123"
    },
    "branch": {
      "id": 12,
      "name": "Downtown Branch",
      "code": "DT01"
    },
    "reporter": {
      "id": 67,
      "first_name": "John",
      "last_name": "Doe",
      "email": "john@example.com"
    },
    "maintenanceTicket": {
      "id": 89,
      "title": "Accident Report - Booking #123",
      "status": "todo",
      "assigned_to": 34,
      // ... other ticket fields
    }
  }
}
```

### **Error Responses**
```json
// 400 Bad Request - Missing description
{
  "success": false,
  "message": "Description is required."
}

// 400 Bad Request - Invalid booking status
{
  "success": false,
  "message": "Accidents can only be reported for active bookings."
}

// 404 Not Found
{
  "success": false,
  "message": "Booking not found."
}

// 400 Bad Request - File errors
{
  "success": false,
  "message": "File size is too large. Maximum size is 100MB per file."
}

{
  "success": false,
  "message": "Too many files. Maximum 10 photos and 10 videos allowed."
}

{
  "success": false,
  "message": "Invalid file type. Only images (JPEG, PNG, GIF, WebP) and videos (MP4, MPEG, MOV, AVI, WebM) are allowed."
}
```

---

## **2. Get All Accidents for a Booking**

### **Endpoint**
```
GET /api/customer/bookings/:bookingId/accidents
GET /api/business/bookings/:bookingId/accidents
```

### **Query Parameters**
```typescript
{
  page?: number;     // Default: 1
  limit?: number;    // Default: 10
}
```

### **Success Response** (200 OK)
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "booking_id": 123,
      "tenant_id": "625e98eb-f6e3-4c42-9623-d1234e0dc5e5",
      "car_id": 45,
      "branch_id": 12,
      "reported_by": 67,
      "location_lat": "40.71277500",
      "location_long": "-74.00597300",
      "description": "Minor collision at intersection",
      "photos": ["https://...jpg", "https://...jpg"],
      "videos": ["https://...mp4"],
      "maintenance_ticket_id": 89,
      "created_at": "2026-02-11T10:30:00.000Z",
      "updated_at": "2026-02-11T10:30:00.000Z",
      "car": {
        "id": 45,
        "make": "Toyota",
        "model": "Camry",
        "license_plate": "ABC123"
      },
      "branch": {
        "id": 12,
        "name": "Downtown Branch",
        "code": "DT01"
      },
      "reporter": {
        "id": 67,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john@example.com"
      },
      "maintenanceTicket": {
        "id": 89,
        "title": "Accident Report - Booking #123",
        "status": "todo"
      }
    }
  ],
  "pagination": {
    "total": 15,
    "page": 1,
    "limit": 10,
    "totalPages": 2
  }
}
```

---

## **3. Get Specific Accident Details**

### **Endpoint**
```
GET /api/customer/bookings/:bookingId/accidents/:accidentId
GET /api/business/bookings/:bookingId/accidents/:accidentId
```

### **Success Response** (200 OK)
```json
{
  "success": true,
  "data": {
    "id": 1,
    "booking_id": 123,
    "tenant_id": "625e98eb-f6e3-4c42-9623-d1234e0dc5e5",
    "car_id": 45,
    "branch_id": 12,
    "reported_by": 67,
    "location_lat": "40.71277500",
    "location_long": "-74.00597300",
    "description": "Minor collision at intersection",
    "photos": ["https://...jpg"],
    "videos": ["https://...mp4"],
    "maintenance_ticket_id": 89,
    "created_at": "2026-02-11T10:30:00.000Z",
    "updated_at": "2026-02-11T10:30:00.000Z",
    "booking": {
      "id": 123,
      "customer_id": 67,
      "car_id": 45,
      "status": "active",
      // ... full booking details
    },
    "car": {
      "id": 45,
      "make": "Toyota",
      "model": "Camry",
      "license_plate": "ABC123",
      "year": 2023
    },
    "branch": {
      "id": 12,
      "name": "Downtown Branch",
      "code": "DT01",
      "address": "123 Main St, City"
    },
    "reporter": {
      "id": 67,
      "first_name": "John",
      "last_name": "Doe",
      "email": "john@example.com",
      "phone": "+1234567890"
    },
    "maintenanceTicket": {
      "id": 89,
      "title": "Accident Report - Booking #123",
      "status": "todo",
      "description": "...",
      "assigned_to": 34,
      "assignee": {
        "id": 34,
        "first_name": "Jane",
        "last_name": "Smith",
        "email": "jane@example.com"
      }
    }
  }
}
```

### **Error Response**
```json
// 404 Not Found
{
  "success": false,
  "message": "Accident not found."
}
```

---

## **4. Update an Accident**

### **Endpoint**
```
PUT /api/customer/bookings/:bookingId/accidents/:accidentId
PUT /api/business/bookings/:bookingId/accidents/:accidentId
```

### **Request Body** (multipart/form-data)
```typescript
{
  description?: string;      // Optional - Updated description
  locationLat?: number;      // Optional - Updated latitude
  locationLong?: number;     // Optional - Updated longitude
  photos?: File[];           // Optional - Additional photos to add (appends to existing)
  videos?: File[];           // Optional - Additional videos to add (appends to existing)
}
```

### **Success Response** (200 OK)
```json
{
  "success": true,
  "message": "Accident updated successfully.",
  "data": {
    "id": 1,
    "booking_id": 123,
    "tenant_id": "625e98eb-f6e3-4c42-9623-d1234e0dc5e5",
    "car_id": 45,
    "branch_id": 12,
    "reported_by": 67,
    "location_lat": "40.71277500",
    "location_long": "-74.00597300",
    "description": "Updated description with more details",
    "photos": [
      "https://...original1.jpg",
      "https://...original2.jpg",
      "https://...new1.jpg"
    ],
    "videos": [
      "https://...original1.mp4",
      "https://...new1.mp4"
    ],
    "maintenance_ticket_id": 89,
    "created_at": "2026-02-11T10:30:00.000Z",
    "updated_at": "2026-02-11T11:45:00.000Z",
    "car": {
      "id": 45,
      "make": "Toyota",
      "model": "Camry",
      "license_plate": "ABC123"
    },
    "branch": {
      "id": 12,
      "name": "Downtown Branch",
      "code": "DT01"
    },
    "reporter": {
      "id": 67,
      "first_name": "John",
      "last_name": "Doe",
      "email": "john@example.com"
    },
    "maintenanceTicket": {
      "id": 89,
      "title": "Accident Report - Booking #123",
      "status": "todo"
    }
  }
}
```

---

## **5. Delete Media from Accident**

### **Endpoint**
```
DELETE /api/customer/bookings/:bookingId/accidents/:accidentId/media
DELETE /api/business/bookings/:bookingId/accidents/:accidentId/media
```

### **Request Body** (application/json)
```json
{
  "mediaType": "photos",  // Required - Either "photos" or "videos"
  "mediaUrl": "https://storageaccount.blob.core.windows.net/accident-media/tenant-id/1/photos/1739123456789-image1.jpg"
}
```

### **Success Response** (200 OK)
```json
{
  "success": true,
  "message": "Media deleted successfully.",
  "data": {
    "id": 1,
    "booking_id": 123,
    "tenant_id": "625e98eb-f6e3-4c42-9623-d1234e0dc5e5",
    "photos": [
      "https://...image2.jpg"
    ],
    "videos": [
      "https://...video1.mp4"
    ],
    // ... other accident fields
  }
}
```

### **Error Responses**
```json
// 400 Bad Request - Missing fields
{
  "success": false,
  "message": "mediaType (photos/videos) and mediaUrl are required."
}

// 400 Bad Request - Invalid mediaType
{
  "success": false,
  "message": "mediaType must be either \"photos\" or \"videos\"."
}

// 404 Not Found - Media not found
{
  "success": false,
  "message": "Media item not found."
}
```

---

## **TypeScript Interfaces**

```typescript
interface AccidentReport {
  id: number;
  booking_id: number;
  tenant_id: string;
  car_id: number;
  branch_id: number;
  reported_by: number;
  location_lat: string | null;
  location_long: string | null;
  description: string;
  photos: string[];
  videos: string[];
  maintenance_ticket_id: number | null;
  created_at: string;
  updated_at: string;
  car?: {
    id: number;
    make: string;
    model: string;
    license_plate: string;
    year?: number;
  };
  branch?: {
    id: number;
    name: string;
    code: string;
    address?: string;
  };
  reporter?: {
    id: number;
    first_name: string;
    last_name: string;
    email: string;
    phone?: string;
  };
  maintenanceTicket?: {
    id: number;
    title: string;
    status: string;
    description?: string;
    assigned_to?: number;
    assignee?: {
      id: number;
      first_name: string;
      last_name: string;
      email: string;
    };
  };
  booking?: any; // Full booking object when included
}

interface ReportAccidentRequest {
  description: string;
  locationLat?: number;
  locationLong?: number;
  assignedTo?: number;
  photos?: File[];
  videos?: File[];
}

interface UpdateAccidentRequest {
  description?: string;
  locationLat?: number;
  locationLong?: number;
  photos?: File[];
  videos?: File[];
}

interface DeleteMediaRequest {
  mediaType: 'photos' | 'videos';
  mediaUrl: string;
}

interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
}
```

---

## **Notes for Frontend Implementation**

1. **File Upload**: Use `FormData` for multipart/form-data requests
2. **Media Type**: Validate file types on frontend before upload
3. **File Size**: Warn users about 100MB limit per file
4. **File Count**: Maximum 10 photos + 10 videos per request
5. **Update Behavior**: Photos and videos are **appended** to existing media, not replaced
6. **Permissions**: Customer users can only access their own bookings; business users can access all tenant bookings
7. **Active Booking**: Accidents can only be reported for bookings with status = 'active'
8. **Auto-ticket**: A maintenance ticket is automatically created when an accident is reported (if operations staff available)

---

## **Example: Reporting an Accident with FormData**

```javascript
const reportAccident = async (bookingId, accidentData) => {
  const formData = new FormData();
  
  // Add text fields
  formData.append('description', accidentData.description);
  if (accidentData.locationLat) formData.append('locationLat', accidentData.locationLat);
  if (accidentData.locationLong) formData.append('locationLong', accidentData.locationLong);
  if (accidentData.assignedTo) formData.append('assignedTo', accidentData.assignedTo);
  
  // Add photos
  if (accidentData.photos && accidentData.photos.length > 0) {
    accidentData.photos.forEach(photo => {
      formData.append('photos', photo);
    });
  }
  
  // Add videos
  if (accidentData.videos && accidentData.videos.length > 0) {
    accidentData.videos.forEach(video => {
      formData.append('videos', video);
    });
  }
  
  const response = await fetch(`/api/customer/bookings/${bookingId}/accidents`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`
      // Don't set Content-Type - browser will set it with boundary
    },
    body: formData
  });
  
  return await response.json();
};
```

---

## **Example: Deleting Media**

```javascript
const deleteMedia = async (bookingId, accidentId, mediaUrl, mediaType) => {
  const response = await fetch(
    `/api/customer/bookings/${bookingId}/accidents/${accidentId}/media`,
    {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        mediaType: mediaType, // 'photos' or 'videos'
        mediaUrl: mediaUrl
      })
    }
  );
  
  return await response.json();
};
```
