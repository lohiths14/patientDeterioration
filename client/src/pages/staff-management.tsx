import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { User } from "@shared/schema";
import { useAuth } from "@/lib/auth";

export default function StaffManagement() {
    const { user } = useAuth();
    const { data: users } = useQuery<User[]>({
        queryKey: ["/api/users"],
    });

    if (user?.role !== "admin") {
        return (
            <div className="flex items-center justify-center h-[50vh]">
                <div className="text-center">
                    <h1 className="text-2xl font-bold text-destructive">Access Denied</h1>
                    <p className="text-muted-foreground">Only administrators can view this page.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h1 className="text-3xl font-bold">Staff Management</h1>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Staff Directory</CardTitle>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Name</TableHead>
                                <TableHead>Role</TableHead>
                                <TableHead>Department</TableHead>
                                <TableHead>Specialization</TableHead>
                                <TableHead>Status</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {users?.map((u) => (
                                <TableRow key={u.id}>
                                    <TableCell className="font-medium">{u.name}</TableCell>
                                    <TableCell className="capitalize">{u.role}</TableCell>
                                    <TableCell>{u.department || "-"}</TableCell>
                                    <TableCell>{u.specialization || "-"}</TableCell>
                                    <TableCell>
                                        <Badge variant={u.onDuty ? "default" : "secondary"}>
                                            {u.onDuty ? "On Duty" : "Off Duty"}
                                        </Badge>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
