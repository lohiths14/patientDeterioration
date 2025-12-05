import { describe, it, expect, vi, beforeEach, Mock } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Router } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  RoleGuard,
  withRoleGuard,
  useHasRole,
  useRoleInfo,
  RoleConditional,
  AdminOnly,
  DoctorOnly,
  NurseOnly,
  MedicalStaffOnly,
} from "../role-guard";
import { useAuth } from "@/lib/auth";

// Mock the auth hook
vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(),
}));

// Helper to create a test wrapper with providers
const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <Router>{children}</Router>
    </QueryClientProvider>
  );
};

describe("RoleGuard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Loading State", () => {
    it("should show default loading component when isLoading is true", () => {
      (useAuth as Mock).mockReturnValue({
        user: null,
        isLoading: true,
      });

      render(
        <RoleGuard allowedRoles={["admin"]}>
          <div>Protected Content</div>
        </RoleGuard>,
        { wrapper: createWrapper() }
      );

      expect(screen.getByText(/verifying access/i)).toBeInTheDocument();
      expect(screen.queryByText("Protected Content")).not.toBeInTheDocument();
    });

    it("should show custom loading component when provided", () => {
      (useAuth as Mock).mockReturnValue({
        user: null,
        isLoading: true,
      });

      render(
        <RoleGuard allowedRoles={["admin"]} loadingComponent={<div>Custom Loading...</div>}>
          <div>Protected Content</div>
        </RoleGuard>,
        { wrapper: createWrapper() }
      );

      expect(screen.getByText("Custom Loading...")).toBeInTheDocument();
    });
  });

  describe("Unauthorized State (Not Logged In)", () => {
    it("should show default unauthorized component when user is null", () => {
      (useAuth as Mock).mockReturnValue({
        user: null,
        isLoading: false,
      });

      render(
        <RoleGuard allowedRoles={["admin"]}>
          <div>Protected Content</div>
        </RoleGuard>,
        { wrapper: createWrapper() }
      );

      expect(screen.getByText(/authentication required/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /sign in/i })).toBeInTheDocument();
      expect(screen.queryByText("Protected Content")).not.toBeInTheDocument();
    });

    it("should show custom unauthorized component when provided", () => {
      (useAuth as Mock).mockReturnValue({
        user: null,
        isLoading: false,
      });

      render(
        <RoleGuard allowedRoles={["admin"]} unauthorizedComponent={<div>Please Login First</div>}>
          <div>Protected Content</div>
        </RoleGuard>,
        { wrapper: createWrapper() }
      );

      expect(screen.getByText("Please Login First")).toBeInTheDocument();
    });

    it("should redirect to fallback path when provided and user is not logged in", () => {
      (useAuth as Mock).mockReturnValue({
        user: null,
        isLoading: false,
      });

      const { container } = render(
        <RoleGuard allowedRoles={["admin"]} fallbackPath="/login">
          <div>Protected Content</div>
        </RoleGuard>,
        { wrapper: createWrapper() }
      );

      // Content should not be rendered when redirecting
      expect(screen.queryByText("Protected Content")).not.toBeInTheDocument();
    });
  });

  describe("Access Denied State (Wrong Role)", () => {
    it("should show default access denied component when user lacks required role", () => {
      (useAuth as Mock).mockReturnValue({
        user: { id: 1, role: "nurse", name: "Test Nurse" },
        isLoading: false,
      });

      render(
        <RoleGuard allowedRoles={["admin"]}>
          <div>Admin Only Content</div>
        </RoleGuard>,
        { wrapper: createWrapper() }
      );

      expect(screen.getByText(/access denied/i)).toBeInTheDocument();
      // "Administrator" appears in both the required roles badge and the contact message
      expect(screen.getAllByText(/administrator/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.queryByText("Admin Only Content")).not.toBeInTheDocument();
    });

    it("should display user's current role in access denied message", () => {
      (useAuth as Mock).mockReturnValue({
        user: { id: 1, role: "nurse", name: "Test Nurse" },
        isLoading: false,
      });

      render(
        <RoleGuard allowedRoles={["admin"]}>
          <div>Admin Only Content</div>
        </RoleGuard>,
        { wrapper: createWrapper() }
      );

      expect(screen.getByText(/your role/i)).toBeInTheDocument();
      expect(screen.getByText(/nurse/i)).toBeInTheDocument();
    });

    it("should show custom access denied component when provided", () => {
      (useAuth as Mock).mockReturnValue({
        user: { id: 1, role: "nurse", name: "Test Nurse" },
        isLoading: false,
      });

      render(
        <RoleGuard allowedRoles={["admin"]} accessDeniedComponent={<div>Custom Access Denied</div>}>
          <div>Admin Only Content</div>
        </RoleGuard>,
        { wrapper: createWrapper() }
      );

      expect(screen.getByText("Custom Access Denied")).toBeInTheDocument();
    });

    it("should not show access denied when showAccessDenied is false", () => {
      (useAuth as Mock).mockReturnValue({
        user: { id: 1, role: "nurse", name: "Test Nurse" },
        isLoading: false,
      });

      const { container } = render(
        <RoleGuard allowedRoles={["admin"]} showAccessDenied={false}>
          <div>Admin Only Content</div>
        </RoleGuard>,
        { wrapper: createWrapper() }
      );

      expect(screen.queryByText(/access denied/i)).not.toBeInTheDocument();
      expect(container.firstChild).toBeNull();
    });

    it("should redirect to fallback path when provided and user lacks role", () => {
      (useAuth as Mock).mockReturnValue({
        user: { id: 1, role: "nurse", name: "Test Nurse" },
        isLoading: false,
      });

      render(
        <RoleGuard allowedRoles={["admin"]} fallbackPath="/nurse">
          <div>Admin Only Content</div>
        </RoleGuard>,
        { wrapper: createWrapper() }
      );

      // Content should not be rendered when redirecting
      expect(screen.queryByText("Admin Only Content")).not.toBeInTheDocument();
    });
  });

  describe("Authorized State", () => {
    it("should render children when user has required role", () => {
      (useAuth as Mock).mockReturnValue({
        user: { id: 1, role: "admin", name: "Test Admin" },
        isLoading: false,
      });

      render(
        <RoleGuard allowedRoles={["admin"]}>
          <div>Admin Only Content</div>
        </RoleGuard>,
        { wrapper: createWrapper() }
      );

      expect(screen.getByText("Admin Only Content")).toBeInTheDocument();
    });

    it("should render children when user has one of multiple allowed roles", () => {
      (useAuth as Mock).mockReturnValue({
        user: { id: 1, role: "doctor", name: "Test Doctor" },
        isLoading: false,
      });

      render(
        <RoleGuard allowedRoles={["admin", "doctor"]}>
          <div>Medical Staff Content</div>
        </RoleGuard>,
        { wrapper: createWrapper() }
      );

      expect(screen.getByText("Medical Staff Content")).toBeInTheDocument();
    });

    it("should render children for admin accessing doctor-level content", () => {
      (useAuth as Mock).mockReturnValue({
        user: { id: 1, role: "admin", name: "Test Admin" },
        isLoading: false,
      });

      render(
        <RoleGuard allowedRoles={["doctor", "admin"]}>
          <div>Doctor or Admin Content</div>
        </RoleGuard>,
        { wrapper: createWrapper() }
      );

      expect(screen.getByText("Doctor or Admin Content")).toBeInTheDocument();
    });
  });
});

describe("withRoleGuard HOC", () => {
  it("should wrap component with RoleGuard", () => {
    (useAuth as Mock).mockReturnValue({
      user: { id: 1, role: "admin", name: "Test Admin" },
      isLoading: false,
    });

    const ProtectedComponent = () => <div>HOC Protected Content</div>;
    const GuardedComponent = withRoleGuard(ProtectedComponent, ["admin"]);

    render(<GuardedComponent />, { wrapper: createWrapper() });

    expect(screen.getByText("HOC Protected Content")).toBeInTheDocument();
  });

  it("should block access when user lacks role", () => {
    (useAuth as Mock).mockReturnValue({
      user: { id: 1, role: "nurse", name: "Test Nurse" },
      isLoading: false,
    });

    const ProtectedComponent = () => <div>HOC Protected Content</div>;
    const GuardedComponent = withRoleGuard(ProtectedComponent, ["admin"]);

    render(<GuardedComponent />, { wrapper: createWrapper() });

    expect(screen.queryByText("HOC Protected Content")).not.toBeInTheDocument();
    expect(screen.getByText(/access denied/i)).toBeInTheDocument();
  });
});

describe("useHasRole Hook", () => {
  const TestComponent = ({ roles }: { roles: string | string[] }) => {
    const hasRole = useHasRole(roles as any);
    return <div>{hasRole ? "Has Role" : "No Role"}</div>;
  };

  it("should return true when user has the specified role", () => {
    (useAuth as Mock).mockReturnValue({
      user: { id: 1, role: "admin", name: "Test Admin" },
      isLoading: false,
    });

    render(<TestComponent roles="admin" />, { wrapper: createWrapper() });

    expect(screen.getByText("Has Role")).toBeInTheDocument();
  });

  it("should return false when user does not have the specified role", () => {
    (useAuth as Mock).mockReturnValue({
      user: { id: 1, role: "nurse", name: "Test Nurse" },
      isLoading: false,
    });

    render(<TestComponent roles="admin" />, { wrapper: createWrapper() });

    expect(screen.getByText("No Role")).toBeInTheDocument();
  });

  it("should return true when user has one of multiple roles", () => {
    (useAuth as Mock).mockReturnValue({
      user: { id: 1, role: "doctor", name: "Test Doctor" },
      isLoading: false,
    });

    render(<TestComponent roles={["admin", "doctor"]} />, { wrapper: createWrapper() });

    expect(screen.getByText("Has Role")).toBeInTheDocument();
  });

  it("should return false when user is not logged in", () => {
    (useAuth as Mock).mockReturnValue({
      user: null,
      isLoading: false,
    });

    render(<TestComponent roles="admin" />, { wrapper: createWrapper() });

    expect(screen.getByText("No Role")).toBeInTheDocument();
  });
});

describe("useRoleInfo Hook", () => {
  const TestComponent = () => {
    const roleInfo = useRoleInfo();
    return (
      <div>
        {roleInfo ? (
          <span data-testid="role-info">{roleInfo.label}</span>
        ) : (
          <span>No Role Info</span>
        )}
      </div>
    );
  };

  it("should return role info for admin", () => {
    (useAuth as Mock).mockReturnValue({
      user: { id: 1, role: "admin", name: "Test Admin" },
      isLoading: false,
    });

    render(<TestComponent />, { wrapper: createWrapper() });

    expect(screen.getByTestId("role-info")).toHaveTextContent("Administrator");
  });

  it("should return role info for doctor", () => {
    (useAuth as Mock).mockReturnValue({
      user: { id: 1, role: "doctor", name: "Test Doctor" },
      isLoading: false,
    });

    render(<TestComponent />, { wrapper: createWrapper() });

    expect(screen.getByTestId("role-info")).toHaveTextContent("Doctor");
  });

  it("should return role info for nurse", () => {
    (useAuth as Mock).mockReturnValue({
      user: { id: 1, role: "nurse", name: "Test Nurse" },
      isLoading: false,
    });

    render(<TestComponent />, { wrapper: createWrapper() });

    expect(screen.getByTestId("role-info")).toHaveTextContent("Nurse");
  });

  it("should return null when user is not logged in", () => {
    (useAuth as Mock).mockReturnValue({
      user: null,
      isLoading: false,
    });

    render(<TestComponent />, { wrapper: createWrapper() });

    expect(screen.getByText("No Role Info")).toBeInTheDocument();
  });
});

describe("RoleConditional", () => {
  it("should render children when user has the required role", () => {
    (useAuth as Mock).mockReturnValue({
      user: { id: 1, role: "admin", name: "Test Admin" },
      isLoading: false,
    });

    render(
      <RoleConditional roles="admin">
        <div>Conditional Content</div>
      </RoleConditional>,
      { wrapper: createWrapper() }
    );

    expect(screen.getByText("Conditional Content")).toBeInTheDocument();
  });

  it("should render fallback when user lacks the required role", () => {
    (useAuth as Mock).mockReturnValue({
      user: { id: 1, role: "nurse", name: "Test Nurse" },
      isLoading: false,
    });

    render(
      <RoleConditional roles="admin" fallback={<div>Fallback Content</div>}>
        <div>Conditional Content</div>
      </RoleConditional>,
      { wrapper: createWrapper() }
    );

    expect(screen.queryByText("Conditional Content")).not.toBeInTheDocument();
    expect(screen.getByText("Fallback Content")).toBeInTheDocument();
  });

  it("should render nothing when user lacks role and no fallback provided", () => {
    (useAuth as Mock).mockReturnValue({
      user: { id: 1, role: "nurse", name: "Test Nurse" },
      isLoading: false,
    });

    const { container } = render(
      <RoleConditional roles="admin">
        <div>Conditional Content</div>
      </RoleConditional>,
      { wrapper: createWrapper() }
    );

    expect(screen.queryByText("Conditional Content")).not.toBeInTheDocument();
  });
});

describe("Role Wrapper Components", () => {
  describe("AdminOnly", () => {
    it("should render children for admin users", () => {
      (useAuth as Mock).mockReturnValue({
        user: { id: 1, role: "admin", name: "Test Admin" },
        isLoading: false,
      });

      render(
        <AdminOnly>
          <div>Admin Content</div>
        </AdminOnly>,
        { wrapper: createWrapper() }
      );

      expect(screen.getByText("Admin Content")).toBeInTheDocument();
    });

    it("should not render children for non-admin users", () => {
      (useAuth as Mock).mockReturnValue({
        user: { id: 1, role: "doctor", name: "Test Doctor" },
        isLoading: false,
      });

      render(
        <AdminOnly>
          <div>Admin Content</div>
        </AdminOnly>,
        { wrapper: createWrapper() }
      );

      expect(screen.queryByText("Admin Content")).not.toBeInTheDocument();
    });

    it("should render fallback for non-admin users", () => {
      (useAuth as Mock).mockReturnValue({
        user: { id: 1, role: "nurse", name: "Test Nurse" },
        isLoading: false,
      });

      render(
        <AdminOnly fallback={<div>Not an admin</div>}>
          <div>Admin Content</div>
        </AdminOnly>,
        { wrapper: createWrapper() }
      );

      expect(screen.getByText("Not an admin")).toBeInTheDocument();
    });
  });

  describe("DoctorOnly", () => {
    it("should render children for doctor users", () => {
      (useAuth as Mock).mockReturnValue({
        user: { id: 1, role: "doctor", name: "Test Doctor" },
        isLoading: false,
      });

      render(
        <DoctorOnly>
          <div>Doctor Content</div>
        </DoctorOnly>,
        { wrapper: createWrapper() }
      );

      expect(screen.getByText("Doctor Content")).toBeInTheDocument();
    });

    it("should render children for admin users (admin has doctor access)", () => {
      (useAuth as Mock).mockReturnValue({
        user: { id: 1, role: "admin", name: "Test Admin" },
        isLoading: false,
      });

      render(
        <DoctorOnly>
          <div>Doctor Content</div>
        </DoctorOnly>,
        { wrapper: createWrapper() }
      );

      expect(screen.getByText("Doctor Content")).toBeInTheDocument();
    });

    it("should not render children for nurse users", () => {
      (useAuth as Mock).mockReturnValue({
        user: { id: 1, role: "nurse", name: "Test Nurse" },
        isLoading: false,
      });

      render(
        <DoctorOnly>
          <div>Doctor Content</div>
        </DoctorOnly>,
        { wrapper: createWrapper() }
      );

      expect(screen.queryByText("Doctor Content")).not.toBeInTheDocument();
    });
  });

  describe("NurseOnly", () => {
    it("should render children for nurse users", () => {
      (useAuth as Mock).mockReturnValue({
        user: { id: 1, role: "nurse", name: "Test Nurse" },
        isLoading: false,
      });

      render(
        <NurseOnly>
          <div>Nurse Content</div>
        </NurseOnly>,
        { wrapper: createWrapper() }
      );

      expect(screen.getByText("Nurse Content")).toBeInTheDocument();
    });

    it("should render children for admin users (admin has nurse access)", () => {
      (useAuth as Mock).mockReturnValue({
        user: { id: 1, role: "admin", name: "Test Admin" },
        isLoading: false,
      });

      render(
        <NurseOnly>
          <div>Nurse Content</div>
        </NurseOnly>,
        { wrapper: createWrapper() }
      );

      expect(screen.getByText("Nurse Content")).toBeInTheDocument();
    });

    it("should not render children for doctor users", () => {
      (useAuth as Mock).mockReturnValue({
        user: { id: 1, role: "doctor", name: "Test Doctor" },
        isLoading: false,
      });

      render(
        <NurseOnly>
          <div>Nurse Content</div>
        </NurseOnly>,
        { wrapper: createWrapper() }
      );

      expect(screen.queryByText("Nurse Content")).not.toBeInTheDocument();
    });
  });

  describe("MedicalStaffOnly", () => {
    it("should render children for all medical staff roles", () => {
      const roles = ["doctor", "nurse", "admin"];

      roles.forEach((role) => {
        (useAuth as Mock).mockReturnValue({
          user: { id: 1, role, name: `Test ${role}` },
          isLoading: false,
        });

        const { unmount } = render(
          <MedicalStaffOnly>
            <div>Medical Staff Content</div>
          </MedicalStaffOnly>,
          { wrapper: createWrapper() }
        );

        expect(screen.getByText("Medical Staff Content")).toBeInTheDocument();
        unmount();
      });
    });
  });
});

describe("Navigation Buttons in Access Denied", () => {
  it("should have a Go Back button", () => {
    (useAuth as Mock).mockReturnValue({
      user: { id: 1, role: "nurse", name: "Test Nurse" },
      isLoading: false,
    });

    render(
      <RoleGuard allowedRoles={["admin"]}>
        <div>Protected Content</div>
      </RoleGuard>,
      { wrapper: createWrapper() }
    );

    expect(screen.getByRole("button", { name: /go back/i })).toBeInTheDocument();
  });

  it("should have a My Dashboard button", () => {
    (useAuth as Mock).mockReturnValue({
      user: { id: 1, role: "nurse", name: "Test Nurse" },
      isLoading: false,
    });

    render(
      <RoleGuard allowedRoles={["admin"]}>
        <div>Protected Content</div>
      </RoleGuard>,
      { wrapper: createWrapper() }
    );

    expect(screen.getByRole("button", { name: /my dashboard/i })).toBeInTheDocument();
  });
});
