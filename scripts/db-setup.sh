#!/bin/bash

# ==============================================
# Patient Deterioration Prediction System
# Database Setup Script
# ==============================================

set -e

echo "🏥 Patient Deterioration Prediction System - Database Setup"
echo "============================================================"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Default values
DB_NAME="${DB_NAME:-patient_deterioration}"
DB_USER="${DB_USER:-patient_admin}"
DB_PASSWORD="${DB_PASSWORD:-$(openssl rand -base64 24)}"
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"

print_step() {
    echo -e "${GREEN}[✓]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[!]${NC} $1"
}

print_error() {
    echo -e "${RED}[✗]${NC} $1"
}

# Function to check if PostgreSQL is running
check_postgres() {
    if command -v pg_isready &> /dev/null; then
        if pg_isready -h $DB_HOST -p $DB_PORT &> /dev/null; then
            print_step "PostgreSQL is running on $DB_HOST:$DB_PORT"
            return 0
        fi
    fi
    return 1
}

# Function to start PostgreSQL with Docker
start_postgres_docker() {
    echo ""
    echo "Starting PostgreSQL with Docker..."
    
    docker run -d \
        --name patient-db \
        -e POSTGRES_DB=$DB_NAME \
        -e POSTGRES_USER=$DB_USER \
        -e POSTGRES_PASSWORD=$DB_PASSWORD \
        -p $DB_PORT:5432 \
        -v patient_db_data:/var/lib/postgresql/data \
        postgres:16-alpine
    
    echo "Waiting for PostgreSQL to start..."
    sleep 5
    
    print_step "PostgreSQL Docker container started"
}

# Function to create database and user (if using existing PostgreSQL)
setup_local_postgres() {
    echo ""
    echo "Setting up database on local PostgreSQL..."
    
    # Create user
    sudo -u postgres psql -c "CREATE USER $DB_USER WITH PASSWORD '$DB_PASSWORD';" 2>/dev/null || true
    
    # Create database
    sudo -u postgres psql -c "CREATE DATABASE $DB_NAME OWNER $DB_USER;" 2>/dev/null || true
    
    # Grant privileges
    sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE $DB_NAME TO $DB_USER;"
    
    print_step "Database and user created"
}

# Function to generate .env configuration
generate_env() {
    local connection_string="postgresql://$DB_USER:$DB_PASSWORD@$DB_HOST:$DB_PORT/$DB_NAME"
    
    echo ""
    echo "============================================================"
    echo "Database Configuration Complete!"
    echo "============================================================"
    echo ""
    echo "Add this to your .env file:"
    echo ""
    echo -e "${GREEN}DATABASE_URL=$connection_string${NC}"
    echo ""
    echo "Or run:"
    echo "echo \"DATABASE_URL=$connection_string\" >> .env"
    echo ""
}

# Function to run Drizzle migrations
run_migrations() {
    echo ""
    echo "Running database migrations with Drizzle..."
    
    npm run db:push
    
    print_step "Database schema pushed successfully"
}

# Function to seed the database
seed_database() {
    echo ""
    echo "Seeding database with sample data..."
    
    npm run db:seed
    
    print_step "Database seeded successfully"
}

# Main menu
show_menu() {
    echo ""
    echo "Select an option:"
    echo "  1) Setup with Docker (recommended for development)"
    echo "  2) Setup with local PostgreSQL"
    echo "  3) Use cloud database (Neon/Supabase)"
    echo "  4) Run migrations only (db:push)"
    echo "  5) Seed database only"
    echo "  6) Exit"
    echo ""
    read -p "Enter option [1-6]: " option
    
    case $option in
        1)
            if ! command -v docker &> /dev/null; then
                print_error "Docker is not installed. Please install Docker first."
                exit 1
            fi
            start_postgres_docker
            generate_env
            echo ""
            read -p "Run migrations now? [y/N]: " run_mig
            if [[ $run_mig =~ ^[Yy]$ ]]; then
                run_migrations
            fi
            ;;
        2)
            if ! check_postgres; then
                print_error "PostgreSQL is not running. Please start PostgreSQL first."
                exit 1
            fi
            setup_local_postgres
            generate_env
            echo ""
            read -p "Run migrations now? [y/N]: " run_mig
            if [[ $run_mig =~ ^[Yy]$ ]]; then
                run_migrations
            fi
            ;;
        3)
            echo ""
            echo "For cloud databases, use one of these providers:"
            echo ""
            echo "  Neon (Recommended):"
            echo "    1. Go to https://neon.tech"
            echo "    2. Create a new project"
            echo "    3. Copy the connection string"
            echo "    4. Add to .env: DATABASE_URL=<connection_string>"
            echo ""
            echo "  Supabase:"
            echo "    1. Go to https://supabase.com"
            echo "    2. Create a new project"
            echo "    3. Go to Settings > Database"
            echo "    4. Copy the connection string (use Transaction mode)"
            echo "    5. Add to .env: DATABASE_URL=<connection_string>"
            echo ""
            echo "After adding DATABASE_URL, run: npm run db:push"
            ;;
        4)
            run_migrations
            ;;
        5)
            seed_database
            ;;
        6)
            echo "Exiting..."
            exit 0
            ;;
        *)
            print_error "Invalid option"
            show_menu
            ;;
    esac
}

# Run the script
show_menu

echo ""
echo "============================================================"
echo "Setup complete! Your database is ready."
echo "============================================================"
