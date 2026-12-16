Feature: Membresías
  In order to manage group membership
  As a group owner or admin
  I want to view, approve, and manage memberships

  Background:
    Given I am signed in as a group owner
    And I have created a group

  Scenario: Un usuario solicita unirse a un grupo público
    Given a second test user for the group
    When the second user opens the group detail page
    And the second user requests to join the group
    Then the membership should be pending
    And the group owner should see the pending request

  Scenario: El propietario aprueba una solicitud de membresía
    Given a second test user for the group
    And the second user has requested to join the group
    When the group owner opens the group detail page
    And the group owner approves the membership request
    Then the membership should be active
    And the member should see the group in their groups

  Scenario: El propietario rechaza una solicitud de membresía
    Given a second test user for the group
    And the second user has requested to join the group
    When the group owner opens the group detail page
    And the group owner rejects the membership request
    Then the membership should not exist

  Scenario: El propietario elimina a un miembro
    Given a second test user for the group
    And the second user is an active member of the group
    When the group owner opens the group detail page
    And the group owner removes the member
    Then the membership should not exist

  # PlanBeBackend todavía no deja que un MEMBER borre su propia membresía (DELETE solo para OWNER/ADMIN).
  @pendiente-backend
  Scenario: Un miembro abandona el grupo
    Given a second test user for the group
    And the second user is an active member of the group
    When the second user opens the group detail page
    And the second user leaves the group
    Then the membership should not exist
    And the group owner should not see the member