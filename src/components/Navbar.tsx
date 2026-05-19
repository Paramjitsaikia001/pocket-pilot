import React from 'react';
import { useAuth } from '../context/AuthContext';
import { auth } from '../lib/firebase';
import { LogOut, LayoutDashboard, ReceiptText, User as UserIcon } from 'lucide-react';

export const Navbar: React.FC = () => {
  const { user, profile } = useAuth();

  return (
    <nav className="fixed top-0 left-0 right-0 h-16 bg-white border-b border-gray-100 z-50 px-4 md:px-8 flex items-center justify-between">
      <div className="flex  items-start md:items-center cursor-pointer">
       <img src="/assets/image.png" className='hidden md:block' width={250} height={200}  alt="logo" />
       <img src="/assets/logo.png" className='block md:hidden' width={50} height={20}  alt="logo" />
      </div>

      <div className="flex items-center gap-4">
        {user ? (
          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-semibold">{profile?.name || 'User'}</p>
              <p className="text-xs text-gray-500">{user.email}</p>
            </div>
            <button
              onClick={() => auth.signOut()}
              className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-600"
              title="Logout"
            >
              <LogOut size={20} />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
             <button className="text-sm font-semibold text-gray-600 px-4 py-2 hover:bg-gray-50 rounded-lg transition-colors">
               Sign In
             </button>
          </div>
        )}
      </div>
    </nav>
  );
};
