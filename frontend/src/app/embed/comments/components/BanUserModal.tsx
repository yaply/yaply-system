"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { UserX, Clock, EyeOff, Ban, User } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";

interface BanUserModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  username: string;
  email?: string;
  onBanUser: (banType: 'timeout' | 'permanent', duration?: string, reason?: string, deleteComments?: 'Don\'t delete comments' | '1 day' | '7 days' | '14 days') => void;
}

const BanUserModal = ({ isOpen, onOpenChange, username, email, onBanUser }: BanUserModalProps) => {
  const [activeTab, setActiveTab] = useState<'timeout' | 'permanent'>('timeout');
  const [timeoutDuration, setTimeoutDuration] = useState('1-day');
  const [customDuration, setCustomDuration] = useState('');
  const [reason, setReason] = useState('');
  const [deleteComments, setDeleteComments] = useState<'Don\'t delete comments' | '1 day' | '7 days' | '14 days'>('Don\'t delete comments');
  const [deleteCommentsOptions,] = useState<string[]>(["Don't delete comments", "1 day", "7 days", "14 days"]);

  const handleBan = () => {
    const duration = timeoutDuration === 'custom' ? customDuration : timeoutDuration;
    onBanUser(activeTab, duration, reason, deleteComments);
    handleClose();
  };

  const handleClose = () => {
    setReason('');
    setCustomDuration('');
    setDeleteComments('Don\'t delete comments');
    setTimeoutDuration('1-day');
    setActiveTab('timeout');
    onOpenChange(false);
  };

  const tabs = [
    { id: 'timeout', label: 'Timeout', icon: Clock, shortLabel: 'Timeout' },
    { id: 'permanent', label: 'Permanent Ban', icon: Ban, shortLabel: 'Permanent' },
  ] as const;

  const timeoutOptions = [
    { value: '1-day', label: '1 Day' },
    { value: '7-days', label: '7 Days' },
    { value: '14-days', label: '14 Days' },
    { value: '28-days', label: '28 Days' },
  ];

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg w-[95vw] max-h-[95vh] flex flex-col">
        <DialogHeader className="pb-2">
          <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
            <UserX className="h-4 w-4 sm:h-5 sm:w-5 text-red-600" />
            Ban User
          </DialogTitle>
          <DialogDescription className="text-sm">
            Choose the type of ban to apply to this user
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto py-2 px-1 space-y-4">
          {/* User Info Section - Move to top */}
          <div className="p-3 bg-muted/50 rounded-md border">
            <div className="flex items-center gap-3">
              {/* User Avatar */}
              <div className="flex-shrink-0">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                  <User className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                </div>
              </div>
              
              {/* User Details */}
              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-medium mb-1">User Information:</h4>
                <div className="space-y-0.5 text-xs sm:text-sm">
                  <p className="truncate"><strong>User:</strong> @{username}</p>
                  <p className="truncate"><strong>Email:</strong> {email || 'Not available'}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Tab Navigation - Mobile optimized */}
          <div className="border-b border-border">
            <nav className="-mb-px flex" aria-label="Tabs">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 whitespace-nowrap pb-2 sm:pb-3 px-1 sm:px-3 border-b-2 font-medium text-xs sm:text-sm focus:outline-none flex items-center justify-center gap-1 sm:gap-1.5
                    ${activeTab === tab.id
                      ? 'border-primary text-primary'
                      : 'border-transparent text-muted-foreground hover:text-foreground hover:border-gray-300'
                    }`}
                >
                  <tab.icon className="h-3 w-3 sm:h-4 sm:w-4" />
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span className="sm:hidden">{tab.shortLabel}</span>
                </button>
              ))}
            </nav>
          </div>

          {/* Tab Content */}
          <div className="space-y-4">
            {activeTab === 'timeout' && (
              <>
                <div className="p-3 bg-blue-50 dark:bg-blue-950/30 rounded-md border border-blue-200 dark:border-blue-800">
                  <p className="text-xs sm:text-sm text-blue-800 dark:text-blue-200">
                    <strong>Timeout:</strong> Temporarily prevents the user from commenting for a specified duration. 
                    The user will see a message that they are temporarily restricted.
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Duration:</label>
                  <Select value={timeoutDuration} onValueChange={setTimeoutDuration}>
                    <SelectTrigger className="h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {timeoutOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <label className="text-sm font-medium">Delete comments from the past:</label>
                  <Select value={deleteComments} onValueChange={value => setDeleteComments(value as 'Don\'t delete comments' | '1 day' | '7 days' | '14 days')}>
                    <SelectTrigger className="h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {deleteCommentsOptions.map((option) => (
                        <SelectItem key={option} value={option}>
                          {option}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            {activeTab === 'permanent' && (
              <>
                <div className="p-3 bg-red-50 dark:bg-red-950/30 rounded-md border border-red-200 dark:border-red-800">
                  <p className="text-xs sm:text-sm text-red-800 dark:text-red-200">
                    <strong>Permanent Ban:</strong> Permanently ban the user so they can no longer post, vote, or flag comments on your site.
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Delete comments from the past:</label>
                  <Select value={deleteComments} onValueChange={value => setDeleteComments(value as 'Don\'t delete comments' | '1 day' | '7 days' | '14 days')}>
                    <SelectTrigger className="h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {deleteCommentsOptions.map((option) => (
                        <SelectItem key={option} value={option}>
                          {option}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            {/* Reason Section */}
            <div className="space-y-2">
              <label htmlFor="ban-reason" className="text-sm font-medium">
                Reason for {activeTab === 'timeout' ? 'timeout' : 'permanent ban'}:
                <span className="text-red-500 ml-1">*</span>
              </label>
              <Textarea
                id="ban-reason"
                placeholder={`Explain why you are ${activeTab === 'timeout' ? 'timing out' : 'permanently banning'} this user...`}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="min-h-[60px] sm:min-h-[80px] text-sm focus:ring-offset-0"
              />
            </div>
          </div>
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2 pt-4 border-t">
          <DialogClose asChild>
            <Button variant="outline" onClick={handleClose} className="w-full sm:w-auto order-2 sm:order-1">
              Cancel
            </Button>
          </DialogClose>
          <Button 
            onClick={handleBan}
            disabled={!reason.trim() || (timeoutDuration === 'custom' && !customDuration.trim())}
            className={`w-full sm:w-auto order-1 sm:order-2
              ${activeTab === 'timeout' ? 'bg-blue-600 hover:bg-blue-700' : 
                'bg-red-600 hover:bg-red-700'}
            `}
          >
            {activeTab === 'timeout' ? (
              <>
                <Clock className="mr-1.5 h-3 w-3 sm:h-4 sm:w-4" />
                <span className="hidden sm:inline">Apply Timeout</span>
                <span className="sm:hidden">Timeout</span>
              </>
            ) : (
              <>
                <Ban className="mr-1.5 h-3 w-3 sm:h-4 sm:w-4" />
                <span className="hidden sm:inline">Permanently Ban</span>
                <span className="sm:hidden">Ban</span>
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default BanUserModal;