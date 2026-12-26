
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard, Building2, Users, CreditCard, Settings,
  Bell, Plus, TrendingUp, UserPlus, Layers, LogOut,
  Trash2, X, RefreshCw
} from "lucide-react";

type Organization = {
  id: string;
  name: string;
  slug: string;
  role: string;
};

type Member = {
  id: string;
  name: string;
  email: string;
  role: string;
};

const API = "http://localhost:5000";

export default function Dashboard() {
  const router = useRouter();

  const [section, setSection] = useState("Dashboard");
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [membersLoading, setMembersLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("MEMBER");
  const [inviteLoading, setInviteLoading] = useState(false);
  const [search, setSearch] = useState("");

  const token =
    typeof window !== "undefined" ? localStorage.getItem("token") : null;

  const organization = organizations[0];

  const requestHeaders = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  });

  const loadOrganizations = async () => {
    if (!token) {
      router.push("/");
      return;
    }

    try {
      setLoading(true);
      const response = await fetch(`${API}/api/organizations/my`, {
        headers: requestHeaders(),
      });
      const data = await response.json();

      if (!response.ok) throw new Error(data.message || "Unable to load organizations.");

      setOrganizations(data.organizations || []);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to connect.");
    } finally {
      setLoading(false);
    }
  };

  const loadMembers = async () => {
    if (!organization || !token) return;

    try {
      setMembersLoading(true);
      const response = await fetch(
        `${API}/api/organizations/${organization.id}/members`,
        { headers: requestHeaders() }
      );
      const data = await response.json();

      if (!response.ok) throw new Error(data.message || "Unable to load members.");

      setMembers(data.members || []);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Unable to load members.");
    } finally {
      setMembersLoading(false);
    }
  };

  useEffect(() => {
    loadOrganizations();
  }, []);

  useEffect(() => {
    if (organization) loadMembers();
  }, [organization?.id]);

  const handleInvite = async () => {
    if (!inviteEmail.trim() || !organization) {
      setMessage("Enter an email address and select an organization.");
      return;
    }

    try {
      setInviteLoading(true);
      setMessage("");

      const response = await fetch(`${API}/api/organizations/members`, {
        method: "POST",
        headers: requestHeaders(),
        body: JSON.stringify({
          organizationId: organization.id,
          email: inviteEmail.trim(),
          role: inviteRole,
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to add member.");

      setInviteEmail("");
      setInviteRole("MEMBER");
      setShowInvite(false);
      setMessage("Member added successfully!");
      await loadMembers();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Unable to add member.");
    } finally {
      setInviteLoading(false);
    }
  };

  const handleRoleChange = async (member: Member, role: string) => {
    if (!organization) return;

    try {
      setMessage("");
      const response = await fetch(
        `${API}/api/organizations/${organization.id}/members/${member.id}/role`,
        {
          method: "PATCH",
          headers: requestHeaders(),
          body: JSON.stringify({ role }),
        }
      );

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to update role.");

      setMessage("Member role updated.");
      await loadMembers();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Unable to update role.");
    }
  };

  const handleRemove = async (member: Member) => {
    if (!organization) return;

    if (!window.confirm(`Remove ${member.name} from this organization?`)) return;

    try {
      const response = await fetch(
        `${API}/api/organizations/${organization.id}/members/${member.id}`,
        {
          method: "DELETE",
          headers: requestHeaders(),
        }
      );

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to remove member.");

      setMessage("Member removed successfully.");
      await loadMembers();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Unable to remove member.");
    }
  };

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    router.push("/");
  };

  const menuItems = [
    { name: "Dashboard", icon: LayoutDashboard },
    { name: "Organization", icon: Building2 },
    { name: "Team Members", icon: Users },
    { name: "Billing", icon: CreditCard },
    { name: "Settings", icon: Settings },
  ];

  const filteredMembers = members.filter((member) =>
    `${member.name} ${member.email} ${member.role}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const changeSection = (name: string) => {
    setSection(name);
    setMessage("");
  };

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900 flex">
      <aside className="hidden md:flex w-64 bg-white border-r border-gray-200 flex-col">
        <div className="h-20 flex items-center gap-3 px-7 border-b">
          <Layers className="text-indigo-600" size={30} />
          <span className="text-2xl font-bold">SaaSFlow</span>
        </div>

        <div className="p-5">
          <p className="text-xs font-semibold text-gray-400 uppercase mb-4">
            Workspace
          </p>
          <nav className="space-y-2">
            {menuItems.map((item) => (
              <button
                key={item.name}
                onClick={() => changeSection(item.name)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left ${
                  section === item.name
                    ? "bg-indigo-50 text-indigo-700 font-semibold"
                    : "text-gray-600 hover:bg-gray-50"
                }`}
              >
                <item.icon size={19} />
                <span className="text-sm">{item.name}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="mt-auto p-5">
          <div className="bg-indigo-50 rounded-xl p-4">
            <p className="font-semibold text-sm text-indigo-900">Need more features?</p>
            <p className="text-xs text-indigo-700 mt-2">
              Upgrade your plan to unlock more possibilities.
            </p>
            <button
              onClick={() => changeSection("Billing")}
              className="mt-4 bg-indigo-600 text-white text-sm px-4 py-2 rounded-lg"
            >
              Upgrade plan
            </button>
          </div>
          <button
            onClick={logout}
            className="mt-5 w-full flex items-center gap-3 p-3 text-red-600 hover:bg-red-50 rounded-lg"
          >
            <LogOut size={18} /> Logout
          </button>
        </div>
      </aside>

      <section className="flex-1 min-w-0">
        <header className="h-20 bg-white border-b flex items-center justify-between px-5 md:px-8">
          <div>
            <h1 className="text-xl font-bold">{section}</h1>
            <p className="text-xs text-gray-500 mt-1">Welcome to SaaSFlow</p>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-500 hidden sm:inline">
              {organization?.name || "Your workspace"}
            </span>
            <button onClick={logout} title="Logout" className="text-gray-500 hover:text-red-600">
              <LogOut size={20} />
            </button>
          </div>
        </header>

        <div className="p-5 md:p-8">
          {message && (
            <div className="mb-5 p-3 rounded-lg bg-indigo-50 text-indigo-700 text-sm flex justify-between">
              {message}
              <button onClick={() => setMessage("")}><X size={17} /></button>
            </div>
          )}

          {error && (
            <div className="mb-5 p-4 bg-red-50 text-red-700 rounded-lg">
              {error}
              <button onClick={loadOrganizations} className="ml-3 underline">Retry</button>
            </div>
          )}

          {loading ? (
            <p className="text-gray-500">Loading your workspace...</p>
          ) : (
            <>
              {section === "Dashboard" && (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
                    <div>
                      <h2 className="text-2xl font-bold">Overview</h2>
                      <p className="text-gray-500 text-sm mt-1">
                        Here's what's happening with your organization.
                      </p>
                    </div>
                    <button
                      onClick={() => changeSection("Organization")}
                      className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-3 rounded-lg text-sm font-semibold"
                    >
                      <Plus size={18} /> View organization
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
                    {[
                      { title: "Total Members", value: String(members.length), icon: Users },
                      { title: "Organizations", value: String(organizations.length), icon: Building2 },
                      { title: "Current Plan", value: "Free", icon: CreditCard },
                      { title: "Account Status", value: "Active", icon: TrendingUp },
                    ].map((stat) => (
                      <div key={stat.title} className="bg-white border rounded-xl p-5">
                        <div className="flex justify-between">
                          <p className="text-sm text-gray-500">{stat.title}</p>
                          <stat.icon className="text-indigo-600" size={21} />
                        </div>
                        <h3 className="text-2xl font-bold mt-4">{stat.value}</h3>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 mt-8">
                    <div className="xl:col-span-2 bg-white border rounded-xl p-6">
                      <h3 className="font-bold text-lg mb-5">Your Organization</h3>
                      {organization ? (
                        <div className="bg-gray-50 rounded-lg p-5">
                          <h4 className="font-semibold text-lg">{organization.name}</h4>
                          <p className="text-sm text-gray-500 mt-1">{organization.slug}</p>
                          <p className="text-sm text-indigo-600 mt-3">Your role: {organization.role}</p>
                        </div>
                      ) : (
                        <p className="text-gray-500">No organization found.</p>
                      )}
                    </div>

                    <div className="bg-white border rounded-xl p-6">
                      <h3 className="font-bold text-lg">Quick Actions</h3>
                      <button
                        onClick={() => { setShowInvite(true); changeSection("Team Members"); }}
                        className="w-full mt-5 flex items-center gap-3 p-3 border rounded-lg hover:bg-gray-50"
                      >
                        <UserPlus className="text-indigo-600" size={20} /> Invite a member
                      </button>
                      <button
                        onClick={() => changeSection("Billing")}
                        className="w-full mt-3 flex items-center gap-3 p-3 border rounded-lg hover:bg-gray-50"
                      >
                        <CreditCard className="text-indigo-600" size={20} /> Manage billing
                      </button>
                      <button
                        onClick={() => changeSection("Settings")}
                        className="w-full mt-3 flex items-center gap-3 p-3 border rounded-lg hover:bg-gray-50"
                      >
                        <Settings className="text-indigo-600" size={20} /> Account settings
                      </button>
                    </div>
                  </div>
                </>
              )}

              {section === "Organization" && (
                <div className="bg-white border rounded-xl p-6">
                  <h2 className="text-xl font-bold mb-5">Organization details</h2>
                  {organization ? (
                    <>
                      <p className="text-lg font-semibold">{organization.name}</p>
                      <p className="text-gray-500 mt-1">{organization.slug}</p>
                      <p className="mt-4 text-sm">Your role: {organization.role}</p>
                      <p className="mt-2 text-sm text-green-600">Status: Active</p>
                    </>
                  ) : <p>No organization found.</p>}
                </div>
              )}

              {section === "Team Members" && (
                <div className="bg-white border rounded-xl p-6">
                  <div className="flex flex-col sm:flex-row justify-between gap-4 mb-6">
                    <div>
                      <h2 className="text-xl font-bold">Team Members</h2>
                      <p className="text-sm text-gray-500 mt-1">
                        Manage your organization members.
                      </p>
                    </div>
                    <button
                      onClick={() => setShowInvite(!showInvite)}
                      className="bg-indigo-600 text-white px-4 py-2 rounded-lg flex items-center gap-2"
                    >
                      <UserPlus size={17} /> Add member
                    </button>
                  </div>

                  {showInvite && (
                    <div className="bg-gray-50 border rounded-lg p-4 mb-6">
                      <h3 className="font-semibold mb-3">Add existing user</h3>
                      <p className="text-xs text-gray-500 mb-3">
                        The user must already have a SaaSFlow account. This does not send an email invitation.
                      </p>
                      <div className="grid sm:grid-cols-3 gap-3">
                        <input
                          type="email"
                          value={inviteEmail}
                          onChange={(e) => setInviteEmail(e.target.value)}
                          placeholder="Email address"
                          className="border rounded-lg p-2"
                        />
                        <select
                          value={inviteRole}
                          onChange={(e) => setInviteRole(e.target.value)}
                          className="border rounded-lg p-2"
                        >
                          <option value="MEMBER">Member</option>
                          <option value="ADMIN">Admin</option>
                          <option value="VIEWER">Viewer</option>
                        </select>
                        <button
                          onClick={handleInvite}
                          disabled={inviteLoading}
                          className="bg-indigo-600 text-white rounded-lg p-2 disabled:opacity-50"
                        >
                          {inviteLoading ? "Adding..." : "Add member"}
                        </button>
                      </div>
                    </div>
                  )}

                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search members..."
                    className="w-full border rounded-lg p-3 mb-5"
                  />

                  {membersLoading ? (
                    <p>Loading members...</p>
                  ) : filteredMembers.length ? (
                    <div className="space-y-4">
                      {filteredMembers.map((member) => (
                        <div key={member.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold">
                              {member.name?.charAt(0)?.toUpperCase() || "U"}
                            </div>
                            <div>
                              <p className="font-semibold">{member.name}</p>
                              <p className="text-sm text-gray-500">{member.email}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <select
                              value={member.role}
                              onChange={(e) => handleRoleChange(member, e.target.value)}
                              disabled={member.role === "OWNER"}
                              className="border rounded-lg p-2 text-sm disabled:bg-gray-100"
                            >
                              <option value="OWNER">Owner</option>
                              <option value="ADMIN">Admin</option>
                              <option value="MEMBER">Member</option>
                              <option value="VIEWER">Viewer</option>
                            </select>
                            {member.role !== "OWNER" && (
                              <button
                                onClick={() => handleRemove(member)}
                                title="Remove member"
                                className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                              >
                                <Trash2 size={18} />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : <p className="text-gray-500">No matching members found.</p>}
                  <button onClick={loadMembers} className="mt-5 flex items-center gap-2 text-indigo-600 text-sm">
                    <RefreshCw size={15} /> Refresh members
                  </button>
                </div>
              )}

              {section === "Billing" && (
                <div className="bg-white border rounded-xl p-6">
                  <h2 className="text-xl font-bold">Subscription & Billing</h2>
                  <p className="text-gray-500 mt-2">Your current plan is Free.</p>
                  <div className="grid md:grid-cols-3 gap-5 mt-6">
                    {[
                      { name: "Free", price: "₹0", description: "For getting started" },
                      { name: "Pro", price: "₹499/month", description: "For growing teams" },
                      { name: "Enterprise", price: "Custom", description: "For larger organizations" },
                    ].map((plan) => (
                      <div key={plan.name} className="border rounded-xl p-5">
                        <h3 className="font-bold text-lg">{plan.name}</h3>
                        <p className="text-2xl font-bold text-indigo-600 mt-3">{plan.price}</p>
                        <p className="text-sm text-gray-500 mt-2">{plan.description}</p>
                        <button
                          disabled={plan.name !== "Free"}
                          className="mt-5 w-full rounded-lg bg-indigo-600 text-white p-2 disabled:bg-gray-300"
                        >
                          {plan.name === "Free" ? "Current plan" : "Coming soon"}
                        </button>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-gray-500 mt-5">
                    Paid subscription checkout and Razorpay integration are not configured yet.
                  </p>
                </div>
              )}

              {section === "Settings" && (
                <div className="bg-white border rounded-xl p-6">
                  <h2 className="text-xl font-bold">Account Settings</h2>
                  <p className="text-gray-500 mt-2">
                    Manage your current session and account.
                  </p>
                  <button
                    onClick={logout}
                    className="mt-6 bg-red-600 hover:bg-red-700 text-white px-5 py-3 rounded-lg flex items-center gap-2"
                  >
                    <LogOut size={18} /> Sign out
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </main>
  );
}
