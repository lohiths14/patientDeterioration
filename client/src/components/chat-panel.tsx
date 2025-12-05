import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useAuth } from "@/lib/auth";
import { apiRequest } from "@/lib/queryClient";
import { Message, User } from "@shared/schema";
import { Send, User as UserIcon } from "lucide-react";

export function ChatPanel() {
    const { user } = useAuth();
    const [selectedUser, setSelectedUser] = useState<User | null>(null);
    const [message, setMessage] = useState("");
    const queryClient = useQueryClient();
    const scrollRef = useRef<HTMLDivElement>(null);

    const { data: users } = useQuery<User[]>({
        queryKey: ["/api/users"],
    });

    const { data: messages } = useQuery<Message[]>({
        queryKey: ["/api/messages"],
        refetchInterval: 3000, // Poll every 3 seconds
    });

    const sendMessageMutation = useMutation({
        mutationFn: async (content: string) => {
            if (!selectedUser) return;
            await apiRequest("POST", "/api/messages", {
                content,
                receiverId: selectedUser.id,
                timestamp: new Date().toISOString(),
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["/api/messages"] });
            setMessage("");
        },
    });

    const filteredMessages = messages?.filter(
        (m) =>
            (m.senderId === user?.id && m.receiverId === selectedUser?.id) ||
            (m.senderId === selectedUser?.id && m.receiverId === user?.id)
    );

    useEffect(() => {
        // Scroll to bottom when messages change
        const scrollContainer = scrollRef.current?.querySelector('[data-radix-scroll-area-viewport]');
        if (scrollContainer) {
            scrollContainer.scrollTop = scrollContainer.scrollHeight;
        }
    }, [filteredMessages, selectedUser]);

    const handleSend = () => {
        if (message.trim() && selectedUser) {
            sendMessageMutation.mutate(message);
        }
    };

    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-[600px]">
            <Card className="md:col-span-1">
                <CardHeader>
                    <CardTitle>Staff</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                    <ScrollArea className="h-[500px]">
                        <div className="flex flex-col gap-1 p-2">
                            {users?.filter(u => u.id !== user?.id).map((u) => (
                                <Button
                                    key={u.id}
                                    variant={selectedUser?.id === u.id ? "secondary" : "ghost"}
                                    className="justify-start gap-2 h-14 w-full"
                                    onClick={() => setSelectedUser(u)}
                                >
                                    <Avatar>
                                        <AvatarFallback>{u.name[0]}</AvatarFallback>
                                    </Avatar>
                                    <div className="text-left overflow-hidden">
                                        <div className="font-medium truncate">{u.name}</div>
                                        <div className="text-xs text-muted-foreground capitalize truncate">{u.role}</div>
                                    </div>
                                </Button>
                            ))}
                        </div>
                    </ScrollArea>
                </CardContent>
            </Card>

            <Card className="md:col-span-2 flex flex-col">
                <CardHeader>
                    <CardTitle>
                        {selectedUser ? `Chat with ${selectedUser.name}` : "Select a user to chat"}
                    </CardTitle>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col p-4 gap-4 overflow-hidden h-[500px]">
                    {selectedUser ? (
                        <>
                            <ScrollArea className="flex-1 pr-4" ref={scrollRef}>
                                <div className="flex flex-col gap-4 min-h-0">
                                    {filteredMessages?.map((m) => (
                                        <div
                                            key={m.id}
                                            className={`flex ${m.senderId === user?.id ? "justify-end" : "justify-start"
                                                }`}
                                        >
                                            <div
                                                className={`max-w-[80%] rounded-lg p-3 ${m.senderId === user?.id
                                                        ? "bg-primary text-primary-foreground"
                                                        : "bg-muted"
                                                    }`}
                                            >
                                                <p>{m.content}</p>
                                                <span className="text-xs opacity-70 block mt-1">
                                                    {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </ScrollArea>
                            <div className="flex gap-2 mt-auto pt-2">
                                <Input
                                    value={message}
                                    onChange={(e) => setMessage(e.target.value)}
                                    placeholder="Type a message..."
                                    onKeyDown={(e) => e.key === "Enter" && handleSend()}
                                />
                                <Button onClick={handleSend} disabled={!message.trim() || sendMessageMutation.isPending}>
                                    <Send className="h-4 w-4" />
                                </Button>
                            </div>
                        </>
                    ) : (
                        <div className="flex-1 flex items-center justify-center text-muted-foreground">
                            <div className="text-center">
                                <UserIcon className="h-12 w-12 mx-auto mb-2 opacity-20" />
                                <p>Select a staff member to start chatting</p>
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
