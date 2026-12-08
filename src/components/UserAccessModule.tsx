import React, { useState } from 'react';
import { Shield, Pencil, Trash2, Check } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { ALL_ERP_MODULES, ErpModuleKey, UserProfile, UserRole } from '../types/erp';
import { updateUserAccess, deleteUserProfile } from '../services/erpService';
import { Modal } from './Modal';
import { StatusText } from './StatusText';

export function UserAccessModule() {
  const { usersList, userProfile } = useErp();
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('');
  const [role, setRole] = useState<UserRole>('staff');
  const [active, setActive] = useState(true);
  const [permissions, setPermissions] = useState<ErpModuleKey[]>([]);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const openEdit = (u: UserProfile) => {
    setEditingUser(u);
    setName(u.name);
    setDepartment(u.department);
    setRole(u.role);
    setActive(u.active);
    setPermissions([...u.permissions]);
    setErrorMsg('');
  };

  const togglePermission = (key: ErpModuleKey) => {
    setPermissions((prev) =>
      prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    if (!name.trim() || !department.trim()) {
      setErrorMsg('Name and department are required.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      await updateUserAccess(editingUser.uid, {
        name: name.trim(),
        department: department.trim(),
        role,
        active,
        permissions:
          role === 'admin'
            ? ALL_ERP_MODULES.map((m) => m.key)
            : permissions,
      });
      setEditingUser(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update user access.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (u: UserProfile) => {
    if (u.uid === userProfile?.uid) return;
    await deleteUserProfile(u.uid);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900">
            Staff &amp; Role Access Control
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure Admin and Staff operational permissions. Staff users appear here once they
            sign in with Google.
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Permitted Modules</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {usersList.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900">{u.name}</div>
                    <div className="text-xs text-slate-500">{u.email}</div>
                  </td>
                  <td className="py-3 px-4 text-slate-700">{u.department}</td>
                  <td className="py-3 px-4">
                    <span className="inline-flex items-center gap-1 text-xs font-mono uppercase font-semibold text-[#0F213E]">
                      <Shield className="w-3.5 h-3.5" />
                      {u.role}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600">
                    {u.role === 'admin'
                      ? 'All ERP Modules'
                      : u.permissions.length > 0
                      ? u.permissions
                          .map((k) => ALL_ERP_MODULES.find((m) => m.key === k)?.label || k)
                          .join(' · ')
                      : 'No modules assigned'}
                  </td>
                  <td className="py-3 px-4">
                    <StatusText status={u.active ? 'Active' : 'Inactive'} />
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(u)}
                        className="p-1.5 text-slate-600 hover:text-[#0F213E] hover:bg-slate-100 rounded transition-colors cursor-pointer"
                        title="Edit user permissions"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      {u.uid !== userProfile?.uid && (
                        <button
                          type="button"
                          onClick={() => handleDelete(u)}
                          className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded transition-colors cursor-pointer"
                          title="Remove user profile"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {usersList.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-sm text-slate-500">
                    No user records loaded.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title="Edit Staff Access & Permissions"
        subtitle={editingUser?.email}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-700 rounded">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">System Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              >
                <option value="staff">Staff (Operational)</option>
                <option value="admin">Admin (Full Control)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Account Status</label>
              <select
                value={active ? 'active' : 'inactive'}
                onChange={(e) => setActive(e.target.value === 'active')}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          {role === 'staff' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-2">
                Permitted Operational Modules
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ALL_ERP_MODULES.map((mod) => {
                  const checked = permissions.includes(mod.key);
                  return (
                    <button
                      key={mod.key}
                      type="button"
                      onClick={() => togglePermission(mod.key)}
                      className={`flex items-start gap-2.5 p-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                        checked
                          ? 'bg-slate-50 border-[#0F213E] text-slate-900'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                          checked
                            ? 'bg-[#0F213E] border-[#0F213E] text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3" />}
                      </span>
                      <span className="text-xs">
                        <span className="font-medium block">{mod.label}</span>
                        <span className="text-slate-500">{mod.description}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setEditingUser(null)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F213E] hover:bg-[#19335E] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Access'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
