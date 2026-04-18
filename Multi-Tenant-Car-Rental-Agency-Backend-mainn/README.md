# Car Agency Backend API

Node.js Express REST API with MySQL database and Sequelize ORM for Car Agency application.

## Project Structure

```
BE/
├── src/
│   ├── config/
│   │   ├── config.js             # Sequelize configuration
│   │   └── database.js           # MySQL raw connection (optional)
│   ├── controllers/
│   │   ├── auth.controller.js    # Authentication controller
│   │   ├── car.controller.js     # Car CRUD controller (Sequelize)
│   │   └── example.controller.js # Example raw SQL controller
│   ├── routes/
│   │   ├── auth.routes.js        # Authentication routes
│   │   ├── car.routes.js         # Car API routes
│   │   └── example.routes.js     # Example routes
│   ├── middleware/
│   │   ├── auth.js               # JWT authentication middleware
│   │   ├── tenant.js             # Multi-tenant middleware
│   │   └── errorHandler.js       # Error handling middleware
│   ├── models/
│   │   ├── index.js              # Sequelize instance
│   │   ├── tenant.model.js       # Tenant model
│   │   ├── user.model.js         # User model
│   │   └── car.model.js          # Car model
│   ├── migrations/               # Database migrations
│   └── seeders/                  # Database seeders
├── server.js                     # Main server entry point
├── .env.example                  # Environment variables template
├── .sequelizerc                  # Sequelize CLI configuration
├── .gitignore
└── package.json
```

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Create a `.env` file in the root directory by copying `.env.example`:

```bash
cp .env.example .env
```

Then update the `.env` file with your MySQL database credentials:

```env
PORT=8001
NODE_ENV=development
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=car_agency
DB_PORT=3306
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
JWT_EXPIRATION=7d
```

### 3. Run the Server

Development mode with auto-reload:
```bash
npm run dev
```

Production mode:
```bash
npm start
```

The server will run on `http://localhost:8000`

## API Endpoints

### Authentication Endpoints

#### Register
- `POST /api/auth/register`

The registration endpoint supports two types of users: **BUSINESS** (agency owners) and **CUSTOMER** (regular users).

**Business Registration** (Create new user and tenant):

Request Body:
```json
{
  "email": "owner@example.com",
  "password": "password123",
  "firstName": "John",
  "lastName": "Doe",
  "phone": "+1234567890",
  "companyName": "ABC Motors",
  "type": "BUSINESS"
}
```

**Required Fields:**
- `email`, `password`, `firstName`, `lastName` - Always required
- `companyName` - Required for BUSINESS type
- `type` - Optional, defaults to "CUSTOMER" if not provided. Must be either "BUSINESS" or "CUSTOMER"

**Note:** For business users, a unique subdomain is automatically generated from the company name.
- Example: "ABC Motors" → subdomain: "abcmotors"
- Example: "Car 1 Agency" → subdomain: "car1agency"
- If subdomain exists, a number is appended (e.g., "abcmotors2", "abcmotors3")

Response (Business):
```json
{
  "success": true,
  "message": "Business user and tenant registered successfully.",
  "data": {
    "user": {
      "id": 1,
      "email": "owner@example.com",
      "first_name": "John",
      "last_name": "Doe",
      "role": "owner",
      "type": "BUSINESS",
      "tenant_id": "uuid-here"
    },
    "tenant": {
      "id": "uuid-here",
      "name": "ABC Motors",
      "subdomain": "abcmotors",
      "company_name": "ABC Motors"
    },
    "token": "jwt-token-here"
  }
}
```

**Customer Registration** (Create user without tenant):

Request Body:
```json
{
  "email": "customer@example.com",
  "password": "password123",
  "firstName": "Jane",
  "lastName": "Smith",
  "phone": "+1234567890",
  "type": "CUSTOMER"
}
```

**Note:**
- Customer users do not have a tenant and `tenant_id` is `null`
- Customer users are assigned the "user" role
- `companyName` is not required for customer registration
- If `type` is omitted, it defaults to "CUSTOMER"

Response (Customer):
```json
{
  "success": true,
  "message": "Customer registered successfully.",
  "data": {
    "user": {
      "id": 2,
      "email": "customer@example.com",
      "first_name": "Jane",
      "last_name": "Smith",
      "role": "user",
      "type": "CUSTOMER",
      "tenant_id": null
    },
    "tenant": null,
    "token": "jwt-token-here"
  }
}
```

#### Login (Works across all tenants)
- `POST /api/auth/login`

Request Body:
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

Response:
```json
{
  "success": true,
  "message": "Login successful.",
  "data": {
    "user": {
      "id": 1,
      "email": "user@example.com",
      "first_name": "John",
      "last_name": "Doe",
      "role": "owner",
      "tenant_id": "uuid-here"
    },
    "tenant": {
      "id": "uuid-here",
      "name": "ABC Motors",
      "subdomain": "abcmotors",
      "company_name": "ABC Motors",
      "status": "active"
    },
    "token": "jwt-token-here"
  }
}
```

JWT Token Claims:
```json
{
  "userId": 1,
  "tenantId": "uuid-here",
  "email": "user@example.com"
}
```

#### Get Profile (Protected)
- `GET /api/auth/profile`
- Requires: `Authorization: Bearer <token>`

#### Update Profile (Protected)
- `PUT /api/auth/profile`
- Requires: `Authorization: Bearer <token>`

Request Body:
```json
{
  "firstName": "John",
  "lastName": "Doe",
  "phone": "+1234567890"
}
```

#### Change Password (Protected)
- `PUT /api/auth/change-password`
- Requires: `Authorization: Bearer <token>`

Request Body:
```json
{
  "currentPassword": "oldpassword",
  "newPassword": "newpassword123"
}
```

### User Management Endpoints (Protected - Admin Only)

#### Get All Users
- `GET /api/users`
- Requires: `Authorization: Bearer <token>` + `canRead` permission

#### Get User by ID
- `GET /api/users/:id`
- Requires: `Authorization: Bearer <token>` + `canRead` permission

#### Get Users by Role
- `GET /api/users/role/:role`
- Requires: `Authorization: Bearer <token>` + `canRead` permission

#### Create New User
- `POST /api/users`
- Requires: `Authorization: Bearer <token>` + `canManageUsers` permission

Request Body:
```json
{
  "email": "newuser@example.com",
  "password": "password123",
  "firstName": "Jane",
  "lastName": "Smith",
  "phone": "+1234567890",
  "role": "operations_staff"
}
```

Valid roles:
- `admin` - Full access to all features
- `owner` - Owner of the agency (business users)
- `branch_manager` - Manage branch operations and view reports
- `operations_staff` - Create, read, and update operations
- `finance_accountant` - Manage financial data and view reports
- `customer_support` - Read and update customer information
- `read_only_auditor` - Read-only access with report viewing
- `user` - Customer/end-user with read-only access (no tenant affiliation)

#### Update User
- `PUT /api/users/:id`
- Requires: `Authorization: Bearer <token>` + `canManageUsers` permission

Request Body:
```json
{
  "firstName": "Jane",
  "lastName": "Smith",
  "phone": "+1234567890",
  "role": "branch_manager",
  "status": "active"
}
```

#### Delete User
- `DELETE /api/users/:id`
- Requires: `Authorization: Bearer <token>` + `canManageUsers` permission

### Role & Permission Endpoints

#### Get All Roles
- `GET /api/roles`
- Requires: `Authorization: Bearer <token>`

Response:
```json
{
  "success": true,
  "data": [
    {
      "role": "admin",
      "level": 6,
      "permissions": {
        "canCreate": true,
        "canRead": true,
        "canUpdate": true,
        "canDelete": true,
        "canManageUsers": true,
        "canManageRoles": true,
        "canViewReports": true,
        "canManageFinance": true,
        "canManageBranches": true
      }
    }
  ]
}
```

#### Get Current User Permissions
- `GET /api/roles/me/permissions`
- Requires: `Authorization: Bearer <token>`

#### Get Role Permissions
- `GET /api/roles/:role`
- Requires: `Authorization: Bearer <token>`

### Branch Management Endpoints

#### Get All Branches
- `GET /api/branches`
- Requires: `Authorization: Bearer <token>` + `canRead` permission

#### Get Main Branch
- `GET /api/branches/main`
- Requires: `Authorization: Bearer <token>` + `canRead` permission

#### Get Branches by Status
- `GET /api/branches/status/:status`
- Requires: `Authorization: Bearer <token>` + `canRead` permission
- Valid statuses: `active`, `inactive`, `temporarily_closed`

#### Get Branch by ID
- `GET /api/branches/:id`
- Requires: `Authorization: Bearer <token>` + `canRead` permission

#### Create New Branch
- `POST /api/branches`
- Requires: `Authorization: Bearer <token>` + `canManageBranches` permission
- **Access:** Only `admin` and `owner` roles

Request Body:
```json
{
  "name": "Downtown Branch",
  "code": "DT001",
  "address": "123 Main Street",
  "city": "New York",
  "state": "NY",
  "country": "USA",
  "postalCode": "10001",
  "phone": "+1234567890",
  "email": "downtown@agency.com",
  "branchManagerId": 5,
  "isMainBranch": false,
  "latitude": 40.7128,
  "longitude": -74.0060,
  "description": "Main downtown location",
  "openingHours": {
    "monday": { "open": "09:00", "close": "18:00", "closed": false },
    "tuesday": { "open": "09:00", "close": "18:00", "closed": false },
    "wednesday": { "open": "09:00", "close": "18:00", "closed": false },
    "thursday": { "open": "09:00", "close": "18:00", "closed": false },
    "friday": { "open": "09:00", "close": "18:00", "closed": false },
    "saturday": { "open": "10:00", "close": "16:00", "closed": false },
    "sunday": { "open": "00:00", "close": "00:00", "closed": true }
  }
}
```

**Notes:**
- `branchManagerId` must be a user with `branch_manager`, `admin`, or `owner` role
- Each branch is automatically linked to the tenant via `tenantId`
- `openingHours` has default values if not provided
- Only one branch can be marked as `isMainBranch: true` (recommended)

#### Update Branch
- `PUT /api/branches/:id`
- Requires: `Authorization: Bearer <token>` + `canManageBranches` permission
- **Access:** Only `admin` and `owner` roles

Request Body (all fields optional):
```json
{
  "name": "Updated Branch Name",
  "branchManagerId": 6,
  "status": "active",
  "openingHours": {
    "monday": { "open": "08:00", "close": "20:00", "closed": false }
  }
}
```

#### Delete Branch
- `DELETE /api/branches/:id`
- Requires: `Authorization: Bearer <token>` + `canManageBranches` permission
- **Access:** Only `admin` and `owner` roles
- **Note:** Cannot delete the main branch

### Tenant Management Endpoints

These endpoints allow viewing and updating tenant (agency) information.

#### Get Tenant Information
- `GET /api/tenant`
- Requires: `Authorization: Bearer <token>`
- **Access:** All authenticated users can view their tenant information

Response:
```json
{
  "success": true,
  "data": {
    "id": "uuid-here",
    "name": "ABC Motors",
    "subdomain": "abcmotors",
    "company_name": "ABC Motors",
    "email": "info@abcmotors.com",
    "phone": "+1234567890",
    "address": "123 Main Street, New York, NY",
    "status": "active",
    "currency": "USD",
    "logo": "/assets/logos/uuid-1234567890.png",
    "primary_color": "#FF5733",
    "secondary_color": "#33FF57",
    "tertiary_color": "#3357FF",
    "created_at": "2024-01-01T10:00:00Z",
    "updated_at": "2024-01-15T14:30:00Z"
  }
}
```

#### Update Tenant Information
- `PUT /api/tenant`
- Requires: `Authorization: Bearer <token>` + `admin` or `owner` role
- **Access:** Only `admin` and `owner` roles can update tenant information

Request Body (all fields optional):
```json
{
  "name": "ABC Motors Inc",
  "subdomain": "abcmotorsinc",
  "currency": "USD",
  "primary_color": "#FF5733",
  "secondary_color": "#33FF57",
  "tertiary_color": "#3357FF"
}
```

**Updatable Fields:**
- `name` - Tenant/Agency name (required if provided, cannot be empty)
- `subdomain` - Unique subdomain (3-100 characters, lowercase letters, numbers, and hyphens only)
- `currency` - ISO 4217 currency code (3-letter uppercase code, e.g., USD, EUR, GBP, or null to clear)
- `primary_color` - Primary brand color in hex format (e.g., #FF5733, or null to clear)
- `secondary_color` - Secondary brand color in hex format (e.g., #33FF57, or null to clear)
- `tertiary_color` - Tertiary brand color in hex format (e.g., #3357FF, or null to clear)

**Validation Rules:**
- `name`: Cannot be empty if provided
- `subdomain`:
  - Must be 3-100 characters long
  - Can only contain lowercase letters, numbers, and hyphens
  - Must be unique across all tenants
  - Automatically converted to lowercase
- `currency`:
  - Must be a valid 3-letter ISO 4217 code (e.g., USD, EUR, GBP, JPY, CAD)
  - Automatically converted to uppercase
  - Can be set to null or empty string to clear the currency
- `primary_color`, `secondary_color`, `tertiary_color`:
  - Must be a valid 6-digit hex color code (e.g., #FF5733, #33FF57, #3357FF)
  - Must start with # followed by exactly 6 hexadecimal characters (0-9, A-F)
  - Automatically converted to uppercase
  - Can be set to null or empty string to clear the color

**Business Rules:**
- Subdomain uniqueness is validated - you'll get an error if the subdomain is already taken
- At least one field must be provided for update
- Currency and colors are optional and can be cleared by setting them to null or empty string

Response:
```json
{
  "success": true,
  "message": "Tenant information updated successfully",
  "data": {
    "id": "uuid-here",
    "name": "ABC Motors Inc",
    "subdomain": "abcmotorsinc",
    "company_name": "ABC Motors",
    "email": "info@abcmotors.com",
    "phone": "+1234567890",
    "address": "123 Main Street, New York, NY",
    "status": "active",
    "currency": "USD",
    "logo": "/assets/logos/uuid-1234567890.png",
    "primary_color": "#FF5733",
    "secondary_color": "#33FF57",
    "tertiary_color": "#3357FF",
    "created_at": "2024-01-01T10:00:00Z",
    "updated_at": "2024-01-15T15:45:00Z"
  }
}
```

Error Response (subdomain already taken):
```json
{
  "success": false,
  "message": "Subdomain is already taken. Please choose another one."
}
```

Error Response (invalid currency):
```json
{
  "success": false,
  "message": "Currency must be a valid 3-letter ISO 4217 code (e.g., USD, EUR, GBP)"
}
```

Error Response (invalid color format):
```json
{
  "success": false,
  "message": "Primary color must be a valid hex color (e.g., #FF5733)"
}
```

#### Upload Tenant Logo
- `PUT /api/tenant/logo`
- Requires: `Authorization: Bearer <token>` + `admin` or `owner` role
- **Access:** Only `admin` and `owner` roles can upload tenant logo
- **Content-Type:** `multipart/form-data`

Request (multipart/form-data):
- Field name: `logo`
- File types: JPEG, PNG, GIF, WebP
- Max file size: 5MB

**Validation Rules:**
- Only image files are accepted (JPEG, JPG, PNG, GIF, WebP)
- Maximum file size is 5MB
- File is automatically renamed using tenant ID and timestamp
- Old logo is automatically deleted when uploading a new one

**Example using curl:**
```bash
curl -X PUT http://localhost:8000/api/tenant/logo \
  -H "Authorization: Bearer <token>" \
  -F "logo=@/path/to/logo.png"
```

**Example using JavaScript (FormData):**
```javascript
const formData = new FormData();
formData.append('logo', fileInput.files[0]);

fetch('http://localhost:8000/api/tenant/logo', {
  method: 'PUT',
  headers: {
    'Authorization': `Bearer ${token}`
  },
  body: formData
});
```

Response:
```json
{
  "success": true,
  "message": "Logo uploaded successfully",
  "data": {
    "id": "uuid-here",
    "name": "ABC Motors Inc",
    "subdomain": "abcmotorsinc",
    "company_name": "ABC Motors",
    "email": "info@abcmotors.com",
    "phone": "+1234567890",
    "address": "123 Main Street, New York, NY",
    "status": "active",
    "currency": "USD",
    "logo": "/assets/logos/uuid-1234567890.png",
    "created_at": "2024-01-01T10:00:00Z",
    "updated_at": "2024-01-15T16:00:00Z"
  }
}
```

**Logo Access:**
The uploaded logo can be accessed via the static URL:
```
http://localhost:8000/assets/logos/uuid-1234567890.png
```

Error Response (no file uploaded):
```json
{
  "success": false,
  "message": "No file uploaded. Please provide a logo file."
}
```

Error Response (invalid file type):
```json
{
  "success": false,
  "message": "Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed."
}
```

Error Response (file too large):
```json
{
  "success": false,
  "message": "File size is too large. Maximum size is 5MB."
}
```

### Car Management Endpoints

The car management system is branch-aware with multi-tenant isolation. Cars are always associated with a specific branch and tenant.

#### Get All Cars in Tenant
- `GET /api/cars`
- Requires: `Authorization: Bearer <token>` + `admin` or `owner` role
- **Access:** Only `admin` and `owner` roles can view all cars across all branches in their tenant

Response:
```json
{
  "success": true,
  "count": 25,
  "data": [
    {
      "id": 1,
      "tenant_id": "uuid-here",
      "branch_id": 1,
      "make": "Toyota",
      "model": "Camry",
      "year": 2023,
      "trim": "XLE",
      "license_plate": "ABC123",
      "vin": "1HGBH41JXMN109186",
      "category": "Sedan",
      "color": "Silver",
      "fuel_type": "Gasoline",
      "transmission": "Automatic",
      "current_mileage": 15000,
      "status": "Available",
      "description": "Well maintained",
      "branch": {
        "id": 1,
        "name": "Downtown Branch",
        "code": "DT001",
        "city": "New York",
        "address": "123 Main St"
      },
      "created_at": "2024-01-15T10:30:00Z",
      "updated_at": "2024-01-15T10:30:00Z"
    }
  ]
}
```

#### Get All Cars in a Specific Branch
- `GET /api/branches/:branchId/cars`
- Requires: `Authorization: Bearer <token>`
- **Access:** All authenticated users can view cars in any branch within their tenant

Response: Same format as above, filtered by branch

#### Get Car by ID in a Specific Branch
- `GET /api/branches/:branchId/cars/:id`
- Requires: `Authorization: Bearer <token>`
- **Access:** All authenticated users

Response:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "tenant_id": "uuid-here",
    "branch_id": 1,
    "make": "Toyota",
    "model": "Camry",
    "year": 2023,
    "trim": "XLE",
    "license_plate": "ABC123",
    "vin": "1HGBH41JXMN109186",
    "category": "Sedan",
    "color": "Silver",
    "fuel_type": "Gasoline",
    "transmission": "Automatic",
    "current_mileage": 15000,
    "status": "Available",
    "description": "Well maintained, single owner",
    "branch": {
      "id": 1,
      "name": "Downtown Branch",
      "code": "DT001",
      "city": "New York",
      "address": "123 Main St",
      "phone": "+1234567890",
      "email": "downtown@agency.com"
    },
    "created_at": "2024-01-15T10:30:00Z",
    "updated_at": "2024-01-15T10:30:00Z"
  }
}
```

#### Create New Car in a Branch
- `POST /api/branches/:branchId/cars`
- Requires: `Authorization: Bearer <token>` + `admin`, `owner`, or assigned `branch_manager` role
- **Access:**
  - `admin` and `owner`: Can create cars in any branch in their tenant
  - `branch_manager`: Can ONLY create cars in their assigned branch (where user.id = branch.branch_manager_id)

Request Body:
```json
{
  "make": "Toyota",
  "model": "Camry",
  "year": 2023,
  "trim": "XLE",
  "license_plate": "ABC123",
  "vin": "1HGBH41JXMN109186",
  "category": "Sedan",
  "color": "Silver",
  "fuel_type": "Gasoline",
  "transmission": "Automatic",
  "current_mileage": 15000,
  "status": "Available",
  "description": "Well maintained, single owner"
}
```

**Required Fields:** `make`, `model`, `year`

**Optional Fields:** `trim`, `license_plate`, `vin`, `category`, `color`, `fuel_type`, `transmission`, `current_mileage`, `status`, `description`

**Valid Categories:** `Economy`, `SUV`, `Luxury`, `Sedan`, `Truck`, `Van`

**Valid Fuel Types:** `Gasoline`, `Diesel`, `Electric`, `Hybrid`

**Valid Transmissions:** `Automatic`, `Manual`

**Valid Statuses:** `Available`, `Rented`, `Maintenance`, `Reserved`

**Business Rules:**
- License plate must be unique within the tenant (not globally)
- VIN must be globally unique (if provided)
- Cannot add cars to inactive or temporarily closed branches
- `tenant_id` and `branch_id` are automatically set from the authenticated user's context

Response:
```json
{
  "success": true,
  "message": "Car created successfully",
  "data": {
    "id": 1,
    "tenant_id": "uuid-here",
    "branch_id": 1,
    "make": "Toyota",
    "model": "Camry",
    "year": 2023,
    "trim": "XLE",
    "license_plate": "ABC123",
    "vin": "1HGBH41JXMN109186",
    "category": "Sedan",
    "color": "Silver",
    "fuel_type": "Gasoline",
    "transmission": "Automatic",
    "current_mileage": 15000,
    "status": "Available",
    "description": "Well maintained, single owner",
    "branch": {
      "id": 1,
      "name": "Downtown Branch",
      "code": "DT001",
      "city": "New York",
      "address": "123 Main St"
    },
    "created_at": "2024-01-15T10:30:00Z",
    "updated_at": "2024-01-15T10:30:00Z"
  }
}
```

#### Update Car in a Branch
- `PUT /api/branches/:branchId/cars/:id`
- Requires: `Authorization: Bearer <token>` + `admin`, `owner`, or assigned `branch_manager` role
- **Access:** Same as create - branch managers can only update cars in their assigned branch

Request Body (all fields optional):
```json
{
  "make": "Toyota",
  "model": "Camry",
  "year": 2024,
  "trim": "XSE",
  "license_plate": "XYZ789",
  "current_mileage": 18000,
  "status": "Rented",
  "description": "Updated description"
}
```

**Business Rules:**
- License plate uniqueness is checked (excluding the current car)
- VIN uniqueness is checked globally (excluding the current car)

Response:
```json
{
  "success": true,
  "message": "Car updated successfully",
  "data": {
    "id": 1,
    "tenant_id": "uuid-here",
    "branch_id": 1,
    "make": "Toyota",
    "model": "Camry",
    "year": 2024,
    "trim": "XSE",
    "license_plate": "XYZ789",
    "current_mileage": 18000,
    "status": "Rented",
    "branch": {
      "id": 1,
      "name": "Downtown Branch",
      "code": "DT001",
      "city": "New York",
      "address": "123 Main St"
    },
    "created_at": "2024-01-15T10:30:00Z",
    "updated_at": "2024-01-20T14:45:00Z"
  }
}
```

#### Delete Car from a Branch
- `DELETE /api/branches/:branchId/cars/:id`
- Requires: `Authorization: Bearer <token>` + `admin`, `owner`, or assigned `branch_manager` role
- **Access:** Same as create - branch managers can only delete cars in their assigned branch

**Business Rules:**
- Cannot delete cars with status `Rented`
- Car must exist in the specified branch and tenant

Response:
```json
{
  "success": true,
  "message": "Car deleted successfully"
}
```

Error Response (if car is rented):
```json
{
  "success": false,
  "message": "Cannot delete a car that is currently rented",
  "carStatus": "Rented"
}
```

### Car Access Control Matrix

| Role | GET /api/cars | GET /branches/:id/cars | POST/PUT/DELETE /branches/:id/cars |
|------|---------------|------------------------|-----------------------------------|
| Admin | ✓ (all cars in tenant) | ✓ | ✓ (any branch in tenant) |
| Owner | ✓ (all cars in tenant) | ✓ | ✓ (any branch in tenant) |
| Branch Manager | ✗ | ✓ | ✓ (assigned branch only) |
| Operations Staff | ✗ | ✓ | ✗ |
| Finance Accountant | ✗ | ✓ | ✗ |
| Customer Support | ✗ | ✓ | ✗ |
| Read-Only Auditor | ✗ | ✓ | ✗ |

**Key Points:**
- All users can view cars in any branch within their tenant
- Only admin, owner, and branch managers can create/update/delete cars
- Branch managers can ONLY manage cars in their assigned branch (where user.id = branch.branch_manager_id)
- Admin and owner can manage cars in any branch within their tenant
- All car queries are automatically filtered by tenant_id (multi-tenant isolation)

## Working with Sequelize ORM

### Creating Models

Models are defined in `src/models/`. Example:

```javascript
const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const ModelName = sequelize.define('ModelName', {
    // Define fields here
  }, {
    tableName: 'table_name',
    timestamps: true,
    underscored: true
  });

  return ModelName;
};
```

Then import in `src/models/index.js`:

```javascript
db.ModelName = require('./modelname.model')(sequelize, Sequelize);
```

### Running Migrations

Create a migration:
```bash
npx sequelize-cli migration:generate --name migration-name
```

Run migrations:
```bash
npx sequelize-cli db:migrate
```

Undo last migration:
```bash
npx sequelize-cli db:migrate:undo
```

### Creating Seeders

Create a seeder:
```bash
npx sequelize-cli seed:generate --name seeder-name
```

Run all seeders:
```bash
npx sequelize-cli db:seed:all
```

Undo last seeder:
```bash
npx sequelize-cli db:seed:undo
```

### Sync Database (Development Only)

To automatically create tables from models (useful in development):

```javascript
const { sequelize } = require('./src/models');

// Sync all models
await sequelize.sync({ alter: true });
```

**Warning**: Don't use `sync()` in production. Use migrations instead.

## Creating New API Endpoints

1. Create a model in `src/models/`
2. Create a controller in `src/controllers/`
3. Create routes in `src/routes/`
4. Import and use routes in `server.js`

Example in server.js:
```javascript
const carRoutes = require('./src/routes/car.routes');
app.use('/api/cars', carRoutes);
```

## Multi-Tenant Architecture

This application implements a multi-tenant architecture where:

1. **Registration**: When a user signs up, a new tenant is automatically created with a unique UUID
2. **User-Tenant Relationship**: Each user is assigned to a tenant (one-to-many relationship)
3. **JWT Authentication**: Login works across all tenants using email/password
4. **Tenant ID in Token**: The JWT token includes the tenant ID in its claims
5. **Tenant Isolation**: Users can only access their own tenant's data

### How Multi-Tenancy Works

1. User registers → New tenant created → User assigned to that tenant
2. User logs in → JWT token issued with `tenantId` in claims
3. Protected endpoints verify the JWT and extract the tenant ID
4. All data queries are filtered by the authenticated user's tenant ID

### Protecting Endpoints with Authentication

```javascript
const authMiddleware = require('./src/middleware/auth');

// Protected route
router.get('/protected-endpoint', authMiddleware, controller);
```

The `authMiddleware` will:
- Verify the JWT token
- Load the user and tenant information
- Attach `req.user` and `req.tenantId` to the request
- Ensure the user and tenant are active

## Role-Based Access Control (RBAC)

The system supports 8 different user roles with varying permission levels:

### Available Roles

| Role | Level | Description |
|------|-------|-------------|
| **admin** | 6 | Full access to all features including user and role management |
| **owner** | 5 | Tenant owner with full access like admin (BUSINESS users) |
| **branch_manager** | 4 | Manage branch operations, view reports, cannot manage branches/users/roles |
| **finance_accountant** | 3 | Manage financial data, view reports, limited operations access |
| **operations_staff** | 2 | Create, read, and update operations, no delete or management access |
| **customer_support** | 1 | Read and update customer information, no create/delete access |
| **read_only_auditor** | 0 | Read-only access with report viewing capabilities |
| **user** | - | Customer/end-user with read-only access (CUSTOMER users, no tenant) |

### Role Permissions Matrix

| Permission | Admin | Owner | Branch Mgr | Finance | Operations | Support | Auditor | User |
|------------|-------|-------|------------|---------|------------|---------|---------|------|
| Create | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✗ | ✗ |
| Read | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Update | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✗ |
| Delete | ✓ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ |
| Manage Users | ✓ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ |
| Manage Roles | ✓ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ |
| View Reports | ✓ | ✓ | ✓ | ✓ | ✗ | ✗ | ✓ | ✗ |
| Manage Finance | ✓ | ✓ | ✗ | ✓ | ✗ | ✗ | ✗ | ✗ |
| **Manage Branches** | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |

**Important Notes:**
- Only `admin` and `owner` roles can create, update, or delete branches. All other roles can only view branch information.
- The `user` role is for CUSTOMER type users who register without a tenant. They have basic read-only access.
- BUSINESS type users (with `type: "BUSINESS"`) are assigned the `owner` role and have a tenant created for them.

### Using Role-Based Authorization

```javascript
const authMiddleware = require('./src/middleware/auth');
const { checkRole, checkPermission } = require('./src/middleware/roleAuth');

// Check specific roles
router.post('/admin-only', authMiddleware, checkRole('admin'), controller);

// Check multiple roles
router.get('/managers', authMiddleware, checkRole('admin', 'branch_manager'), controller);

// Check specific permission
router.post('/create', authMiddleware, checkPermission('canCreate'), controller);
router.delete('/delete/:id', authMiddleware, checkPermission('canDelete'), controller);
```

### Permission Types

- `canCreate` - Create new records
- `canRead` - View/read records
- `canUpdate` - Modify existing records
- `canDelete` - Delete records
- `canManageUsers` - Create, update, delete users
- `canManageRoles` - Assign and modify user roles
- `canViewReports` - Access reporting features
- `canManageFinance` - Access financial operations
- `canManageBranches` - Manage branch operations

## Dependencies

- **express**: Web framework
- **mysql2**: MySQL client with promise support
- **sequelize**: ORM for Node.js
- **sequelize-cli**: Sequelize command line tools
- **jsonwebtoken**: JWT token generation and verification
- **bcryptjs**: Password hashing
- **dotenv**: Environment variable management
- **cors**: Cross-origin resource sharing
- **body-parser**: Parse incoming request bodies
- **nodemon**: Auto-reload server during development (dev dependency)

## Database Approaches

This project supports two approaches for database access:

1. **Sequelize ORM** (Recommended): Use for most operations. See `src/controllers/car.controller.js` and `src/controllers/auth.controller.js`
2. **Raw MySQL2**: Use for complex queries. See `src/controllers/example.controller.js`

Both connections are tested on server startup.
