"use client";

import React, { useEffect, useState } from "react";
import { InterestService } from "@/api/interestApi";
import { clientAuthProvider } from "@/lib/authProvider";
import { User, hasRole } from "@/types/user";
import { Interest } from "@/types/interest";
import { RequireAuth } from "@/components/common/RequireAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, CheckCircle, Trash2, Edit2 } from "lucide-react";

export default function AdminInterestsPage() {
    return (
        <RequireAuth>
            <InterestsAdmin />
        </RequireAuth>
    );
}

function InterestsAdmin() {
    const [currentUser, setCurrentUser] = useState<User | null>(null);
    const [interests, setInterests] = useState<Interest[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchText, setSearchText] = useState("");
    const [isCreating, setIsCreating] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editingName, setEditingName] = useState("");
    const [successMessage, setSuccessMessage] = useState<string | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [newInterestName, setNewInterestName] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const authProvider = clientAuthProvider();
    const interestService = new InterestService(authProvider);

    useEffect(() => {
        let active = true;
        const checkAuthAndLoadData = async () => {
            try {
                // Check if user is admin
                const response = await fetch('/api/identity', {
                    headers: { 'Accept': 'application/hal+json' },
                });
                if (response.ok) {
                    const data = await response.json();
                    if (active) {
                        setCurrentUser(data);
                        if (!hasRole(data, 'ROLE_ADMIN')) {
                            setErrorMessage('No tienes permiso para acceder a esta página.');
                            return;
                        }
                    }
                }
            } catch (err) {
                console.error(err);
            }

            // Load interests
            try {
                const data = await interestService.getInterests();
                if (active) setInterests(data);
            } catch (err) {
                console.error(err);
                if (active) setErrorMessage('Error al cargar los intereses.');
            } finally {
                if (active) setLoading(false);
            }
        };

        checkAuthAndLoadData();
        return () => { active = false; };
    }, [interestService]);

    const handleSearch = async (text: string) => {
        setSearchText(text);
        if (!text.trim()) {
            try {
                const data = await interestService.getInterests();
                setInterests(data);
            } catch (err) {
                setErrorMessage('Error al cargar los intereses.');
            }
            return;
        }

        try {
            const data = await interestService.searchInterests(text);
            setInterests(data);
        } catch (err) {
            setErrorMessage('Error al buscar intereses.');
        }
    };

    const handleCreate = async () => {
        if (!newInterestName.trim()) {
            setErrorMessage('El nombre del interés no puede estar vacío.');
            return;
        }

        setSubmitting(true);
        setErrorMessage(null);
        try {
            const { interest, errors } = await interestService.createInterest({ name: newInterestName });
            if (errors && Object.keys(errors).length > 0) {
                setErrorMessage(Object.values(errors).join(', '));
            } else {
                setInterests([...interests, interest]);
                setNewInterestName("");
                setIsCreating(false);
                setSuccessMessage("Interés creado correctamente.");
                setTimeout(() => setSuccessMessage(null), 3000);
            }
        } catch (err) {
            setErrorMessage(err instanceof Error ? err.message : 'Error al crear el interés.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleUpdate = async (id: string) => {
        if (!editingName.trim()) {
            setErrorMessage('El nombre del interés no puede estar vacío.');
            return;
        }

        setSubmitting(true);
        setErrorMessage(null);
        try {
            const { interest, errors } = await interestService.updateInterest(id, { name: editingName });
            if (errors && Object.keys(errors).length > 0) {
                setErrorMessage(Object.values(errors).join(', '));
            } else {
                setInterests(interests.map(i => i.uri?.includes(id) ? interest : i));
                setEditingId(null);
                setEditingName("");
                setSuccessMessage("Interés actualizado correctamente.");
                setTimeout(() => setSuccessMessage(null), 3000);
            }
        } catch (err) {
            setErrorMessage(err instanceof Error ? err.message : 'Error al actualizar el interés.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!window.confirm('¿Estás seguro de que deseas eliminar este interés?')) {
            return;
        }

        setSubmitting(true);
        setErrorMessage(null);
        try {
            await interestService.deleteInterest(id);
            setInterests(interests.filter(i => !i.uri?.includes(id)));
            setSuccessMessage("Interés eliminado correctamente.");
            setTimeout(() => setSuccessMessage(null), 3000);
        } catch (err) {
            setErrorMessage(err instanceof Error ? err.message : 'Error al eliminar el interés.');
        } finally {
            setSubmitting(false);
        }
    };

    if (!currentUser || !hasRole(currentUser, 'ROLE_ADMIN')) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
                <Alert className="border-red-200 bg-red-50 dark:bg-red-900/20 max-w-md">
                    <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
                    <AlertDescription className="text-red-800 dark:text-red-200">
                        No tienes permiso para acceder a esta página. Solo los administradores pueden gestionar intereses.
                    </AlertDescription>
                </Alert>
            </div>
        );
    }

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
                <p>Cargando...</p>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-zinc-50 font-sans dark:bg-black p-8">
            <main className="max-w-4xl mx-auto bg-white dark:bg-gray-900 rounded-lg p-8">
                <h1 className="text-3xl font-bold mb-8">Gestión de Intereses</h1>

                {successMessage && (
                    <Alert className="w-full mb-6 border-green-200 bg-green-50 dark:bg-green-900/20">
                        <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
                        <AlertDescription className="text-green-800 dark:text-green-200">
                            {successMessage}
                        </AlertDescription>
                    </Alert>
                )}

                {errorMessage && (
                    <Alert className="w-full mb-6 border-red-200 bg-red-50 dark:bg-red-900/20">
                        <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
                        <AlertDescription className="text-red-800 dark:text-red-200">
                            {errorMessage}
                        </AlertDescription>
                    </Alert>
                )}

                {/* Search */}
                <div className="mb-6">
                    <label className="block text-sm font-medium mb-2">Buscar intereses</label>
                    <Input
                        type="text"
                        placeholder="Buscar por nombre..."
                        value={searchText}
                        onChange={(e) => handleSearch(e.target.value)}
                    />
                </div>

                {/* Create Form */}
                {isCreating ? (
                    <div className="mb-6 p-4 border rounded-lg">
                        <div className="flex gap-2">
                            <Input
                                type="text"
                                placeholder="Nombre del interés"
                                value={newInterestName}
                                onChange={(e) => setNewInterestName(e.target.value)}
                            />
                            <Button
                                onClick={handleCreate}
                                disabled={submitting}
                            >
                                {submitting ? 'Creando...' : 'Crear'}
                            </Button>
                            <Button
                                variant="outline"
                                onClick={() => {
                                    setIsCreating(false);
                                    setNewInterestName("");
                                }}
                                disabled={submitting}
                            >
                                Cancelar
                            </Button>
                        </div>
                    </div>
                ) : (
                    <Button
                        onClick={() => setIsCreating(true)}
                        className="mb-6"
                    >
                        Nuevo Interés
                    </Button>
                )}

                {/* Interests Table */}
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="border-b">
                            <tr>
                                <th className="text-left py-2 px-4">Nombre</th>
                                <th className="text-right py-2 px-4">Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {interests.length === 0 ? (
                                <tr>
                                    <td colSpan={2} className="text-center py-4 text-gray-500">
                                        No hay intereses
                                    </td>
                                </tr>
                            ) : (
                                interests.map((interest) => (
                                    <tr key={interest.uri} className="border-b hover:bg-gray-50 dark:hover:bg-gray-800">
                                        <td className="py-3 px-4">
                                            {editingId === interest.uri ? (
                                                <Input
                                                    type="text"
                                                    value={editingName}
                                                    onChange={(e) => setEditingName(e.target.value)}
                                                    className="w-full"
                                                />
                                            ) : (
                                                interest.name
                                            )}
                                        </td>
                                        <td className="text-right py-3 px-4">
                                            {editingId === interest.uri ? (
                                                <>
                                                    <Button
                                                        size="sm"
                                                        onClick={() => handleUpdate(interest.uri!)}
                                                        disabled={submitting}
                                                        className="mr-2"
                                                    >
                                                        Guardar
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => {
                                                            setEditingId(null);
                                                            setEditingName("");
                                                        }}
                                                        disabled={submitting}
                                                    >
                                                        Cancelar
                                                    </Button>
                                                </>
                                            ) : (
                                                <>
                                                    <Button
                                                        size="sm"
                                                        variant="ghost"
                                                        onClick={() => {
                                                            setEditingId(interest.uri!);
                                                            setEditingName(interest.name);
                                                        }}
                                                        className="mr-2"
                                                    >
                                                        <Edit2 className="h-4 w-4" />
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        variant="ghost"
                                                        onClick={() => handleDelete(interest.uri!)}
                                                        disabled={submitting}
                                                        className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                </>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </main>
        </div>
    );
}
